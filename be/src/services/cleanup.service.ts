import { AppError } from '@/http/error';
import { createAuditLog } from '@/utils/audit.util';
import { getLogger } from '@/utils/logger';
import { deleteFromR2 } from '@/utils/r2-utils';
import prisma from '../../prisma/client';

const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_LOG_RETENTION_DAYS = 30;
export const MIN_LOG_RETENTION_DAYS = 7;
export const DEFAULT_LOG_PRUNE_BATCH_SIZE = 1000;
export const DEFAULT_LOG_PRUNE_MAX_BATCHES = 50;

export interface LogRetentionPreviewResult {
  retentionDays: number;
  cutoffDate: Date;
  eligible: {
    iotAttendanceLogs: number;
    auditLogs: number;
    activityLogs: number;
    refreshTokens: number;
    total: number;
  };
}

export interface LogRetentionCleanupResult {
  retentionDays: number;
  cutoffDate: Date;
  deleted: {
    iotAttendanceLogs: number;
    auditLogs: number;
    activityLogs: number;
    refreshTokens: number;
  };
  totalDeleted: number;
  hasMore: boolean;
  auditSummaryRecorded: boolean;
}

interface PrunableLogDelegate {
  findMany: (args: {
    where: Record<string, unknown>;
    select: { id: true };
    orderBy: Array<Record<string, 'asc' | 'desc'>>;
    take: number;
  }) => Promise<Array<{ id: string }>>;
  deleteMany: (args: { where: { id: { in: string[] } } }) => Promise<{ count: number }>;
}

function buildLogRetentionFilters(cutoffDate: Date) {
  return {
    iotAttendanceLog: { createdAt: { lt: cutoffDate } },
    auditLog: { createdAt: { lt: cutoffDate } },
    activityLog: { createdAt: { lt: cutoffDate } },
    refreshToken: {
      OR: [
        { expiresAt: { not: null, lt: cutoffDate } },
        { revokedAt: { not: null, lt: cutoffDate } },
      ],
    },
  };
}

/**
 * Service untuk cleanup/maintenance data.
 * Menangani penghapusan permanen user yang sudah soft-deleted beserta relasinya,
 * serta penghapusan file orphan di database & Cloudflare R2.
 *
 * IMPORTANT: Service ini menghapus data secara permanen!
 * Hanya dijalankan melalui cron job POST dengan otorisasi CRON_SECRET.
 */
class CleanupService {
  /**
   * Hapus user yang sudah dinonaktifkan (isActive = false atau deletedAt != null)
   * dan sudah melewati grace period (default 30 hari).
   */
  public async deleteInactiveUsers(
    gracePeriodDays = 30,
    systemUserId?: string,
  ): Promise<{
    deletedCount: number;
    deletedUsers: Array<{ id: string; email: string; deletedAt: Date | null }>;
  }> {
    const gracePeriodDate = new Date(Date.now() - gracePeriodDays * 24 * 60 * 60 * 1000);

    const eligibleUsers = await prisma.user.findMany({
      where: {
        archivedAt: null,
        AND: [
          {
            OR: [{ isActive: false }, { deletedAt: { not: null } }],
          },
          {
            OR: [
              { deletedAt: { lte: gracePeriodDate } },
              {
                AND: [{ isActive: false }, { updatedAt: { lte: gracePeriodDate } }],
              },
            ],
          },
        ],
        OR: [
          { internProfile: { is: null } },
          { internProfile: { is: { internships: { none: { status: 'ARCHIVED' } } } } },
        ],
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        deletedAt: true,
        isActive: true,
        internProfile: { select: { id: true } },
        avatarFileId: true,
      },
    });

    if (eligibleUsers.length === 0) {
      return { deletedCount: 0, deletedUsers: [] };
    }

    const deletedUsers: Array<{ id: string; email: string; deletedAt: Date | null }> = [];
    let successCount = 0;

    for (const user of eligibleUsers) {
      try {
        await prisma.$transaction(async (tx) => {
          const softDeleteFileIds = new Set<string>();
          if (user.avatarFileId) {
            softDeleteFileIds.add(user.avatarFileId);
          }

          // 1. Delete InternProfile dan seluruh relasi turunannya
          if (user.internProfile) {
            const internProfileId = user.internProfile.id;

            const applications = await tx.internshipApplication.findMany({
              where: { internProfileId },
              select: {
                id: true,
                introductionLetterFileId: true,
                documents: { select: { fileId: true } },
                internship: {
                  select: {
                    id: true,
                    certificate: { select: { fileId: true } },
                  },
                },
              },
            });

            for (const app of applications) {
              if (app.introductionLetterFileId) {
                softDeleteFileIds.add(app.introductionLetterFileId);
              }
              for (const doc of app.documents) {
                softDeleteFileIds.add(doc.fileId);
              }

              if (app.internship) {
                const internshipId = app.internship.id;

                if (app.internship.certificate?.fileId) {
                  softDeleteFileIds.add(app.internship.certificate.fileId);
                }

                // Kumpulkan evidence files dari koreksi absensi
                const corrections = await tx.attendanceCorrectionRequest.findMany({
                  where: { internshipId },
                  select: { evidenceFileId: true },
                });
                for (const corr of corrections) {
                  if (corr.evidenceFileId) softDeleteFileIds.add(corr.evidenceFileId);
                }

                await tx.attendanceCorrectionRequest.deleteMany({
                  where: { internshipId },
                });

                await tx.attendanceViolation.deleteMany({
                  where: { attendance: { internshipId } },
                });

                await tx.attendanceOverride.deleteMany({
                  where: { attendance: { internshipId } },
                });

                await tx.attendanceLog.deleteMany({
                  where: { attendance: { internshipId } },
                });

                await tx.attendance.deleteMany({
                  where: { internshipId },
                });

                await tx.supervisorAssignment.deleteMany({
                  where: { internshipId },
                });

                await tx.onboardingHistory.deleteMany({
                  where: { internshipId },
                });

                await tx.internshipStatusHistory.deleteMany({
                  where: { internshipId },
                });

                // Hapus sertifikat sebelum evaluasi karena Certificate.evaluationId bersifat Restrict
                await tx.certificate.deleteMany({
                  where: { internshipId },
                });

                await tx.internshipEvaluation.deleteMany({
                  where: { internshipId },
                });

                await tx.internship.delete({
                  where: { id: internshipId },
                });
              }

              // Hapus dokumen lampiran sebelum aplikasi dihapus
              await tx.applicationDocument.deleteMany({
                where: { applicationId: app.id },
              });

              await tx.internshipApplication.delete({
                where: { id: app.id },
              });
            }

            await tx.internProfileSkill.deleteMany({
              where: { internProfileId },
            });

            await tx.internProfile.delete({
              where: { id: internProfileId },
            });
          }

          // 2. Hapus / lepaskan relasi langsung User agar FK `onDelete: Restrict` tidak memblokir penghapusan
          await tx.attendanceCorrectionRequest.deleteMany({
            where: { internId: user.id },
          });
          await tx.attendanceCorrectionRequest.updateMany({
            where: { supervisorId: user.id },
            data: { supervisorId: null },
          });
          await tx.attendanceCorrectionRequest.updateMany({
            where: { reviewedById: user.id },
            data: { reviewedById: null },
          });

          await tx.pushSubscription.deleteMany({
            where: { userId: user.id },
          });

          await tx.notificationRead.deleteMany({
            where: { userId: user.id },
          });
          await tx.notification.updateMany({
            where: { senderId: user.id },
            data: { senderId: null },
          });

          await tx.refreshToken.deleteMany({
            where: { userId: user.id },
          });

          await tx.userRole.updateMany({
            where: { assignedById: user.id },
            data: { assignedById: null },
          });
          await tx.userRole.deleteMany({
            where: { userId: user.id },
          });

          // Pertahankan jejak audit & aktivitas dengan melepaskan FK userId (nullable)
          await tx.auditLog.updateMany({
            where: { userId: user.id },
            data: { userId: null },
          });
          await tx.activityLog.updateMany({
            where: { userId: user.id },
            data: { userId: null },
          });

          // Lepaskan referensi opsional lainnya bila user dulunya HR/Supervisor
          await tx.internshipApplication.updateMany({
            where: { reviewedById: user.id },
            data: { reviewedById: null },
          });
          await tx.internshipStatusHistory.updateMany({
            where: { changedById: user.id },
            data: { changedById: null },
          });
          await tx.supervisorAssignment.updateMany({
            where: { supervisorId: user.id },
            data: { supervisorId: null, isActive: false },
          });
          await tx.supervisorAssignment.updateMany({
            where: { assignedById: user.id },
            data: { assignedById: null },
          });
          await tx.certificate.updateMany({
            where: { generatedById: user.id },
            data: { generatedById: null },
          });
          await tx.certificate.updateMany({
            where: { approvedById: user.id },
            data: { approvedById: null },
          });
          await tx.internshipQuota.updateMany({
            where: { createdBy: user.id },
            data: { createdBy: null },
          });
          await tx.guideContent.updateMany({
            where: { createdById: user.id },
            data: { createdById: null },
          });

          // 3. Soft delete file yang diunggah & lepaskan FK uploadedById agar user bisa dihapus
          await tx.file.updateMany({
            where: { uploadedById: user.id },
            data: { deletedAt: new Date(), uploadedById: null },
          });

          if (softDeleteFileIds.size > 0) {
            await tx.file.updateMany({
              where: { id: { in: Array.from(softDeleteFileIds) } },
              data: { deletedAt: new Date() },
            });
          }

          // 4. Catat audit log cleanup jika systemUserId valid & berbeda dari user yang dihapus
          if (systemUserId && systemUserId !== user.id) {
            await createAuditLog(tx, {
              userId: systemUserId,
              module: 'CLEANUP',
              action: 'DELETE_INACTIVE_USER',
              tableName: 'users',
              recordId: user.id,
              oldData: {
                email: user.email,
                fullName: user.fullName,
                isActive: user.isActive,
                deletedAt: user.deletedAt,
              },
            });
          }

          // 5. Hapus record user
          await tx.user.delete({
            where: { id: user.id },
          });

          deletedUsers.push({
            id: user.id,
            email: user.email,
            deletedAt: user.deletedAt,
          });
          successCount++;
        });
      } catch (error) {
        getLogger().error(
          { err: error, userId: user.id, email: user.email },
          '[CleanupService] Failed to permanently delete inactive user',
        );
      }
    }

    return {
      deletedCount: successCount,
      deletedUsers,
    };
  }

  /**
   * Preview daftar user yang eligible untuk permanent deletion.
   */
  public async getInactiveUsersCount(gracePeriodDays = 30): Promise<{
    count: number;
    users: Array<{
      id: string;
      email: string;
      fullName: string;
      isActive: boolean;
      deletedAt: Date | null;
      daysSinceInactive: number;
    }>;
  }> {
    const gracePeriodDate = new Date(Date.now() - gracePeriodDays * 24 * 60 * 60 * 1000);

    const users = await prisma.user.findMany({
      where: {
        archivedAt: null,
        AND: [
          {
            OR: [{ isActive: false }, { deletedAt: { not: null } }],
          },
          {
            OR: [
              { deletedAt: { lte: gracePeriodDate } },
              {
                AND: [{ isActive: false }, { updatedAt: { lte: gracePeriodDate } }],
              },
            ],
          },
        ],
        OR: [
          { internProfile: { is: null } },
          { internProfile: { is: { internships: { none: { status: 'ARCHIVED' } } } } },
        ],
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        deletedAt: true,
        updatedAt: true,
      },
    });

    const now = Date.now();
    const usersWithDays = users.map((user) => {
      const inactiveDate = user.deletedAt || user.updatedAt || new Date();
      const daysSinceInactive = Math.floor(
        (now - new Date(inactiveDate).getTime()) / (1000 * 60 * 60 * 24),
      );

      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isActive: user.isActive,
        deletedAt: user.deletedAt,
        daysSinceInactive,
      };
    });

    return {
      count: users.length,
      users: usersWithDays,
    };
  }

  /**
   * Hapus file orphan (sudah soft-deleted melewati grace period dan tidak direferensikan entitas manapun)
   * dari database sekaligus menghapus objek fisiknya di Cloudflare R2.
   */
  public async deleteOrphanedFiles(gracePeriodDays = 60): Promise<{
    deletedCount: number;
    deletedFileIds: string[];
  }> {
    const gracePeriodDate = new Date(Date.now() - gracePeriodDays * 24 * 60 * 60 * 1000);

    const orphanedFiles = await prisma.file.findMany({
      where: {
        deletedAt: {
          not: null,
          lte: gracePeriodDate,
        },
      },
      select: {
        id: true,
        url: true,
        originalName: true,
        storageProvider: true,
        _count: {
          select: {
            certificateTemplates: true,
            certificates: true,
            applicationLetters: true,
            avatarUsers: true,
            applicationDocuments: true,
            correctionEvidenceFiles: true,
            certificateSignatures: true,
            certificateStamps: true,
            certificateSettingTemplates: true,
          },
        },
      },
    });

    if (orphanedFiles.length === 0) {
      return { deletedCount: 0, deletedFileIds: [] };
    }

    const deletedFileIds: string[] = [];

    for (const file of orphanedFiles) {
      const totalRefs = Object.values(file._count).reduce((sum, count) => sum + count, 0);
      if (totalRefs > 0) {
        continue;
      }

      try {
        await prisma.file.delete({
          where: { id: file.id },
        });
        deletedFileIds.push(file.id);

        if (file.url && file.storageProvider === 'r2') {
          await deleteFromR2(file.url).catch((r2Err) => {
            getLogger().warn(
              { err: r2Err, fileId: file.id, url: file.url },
              '[CleanupService] Failed to delete R2 object for orphaned file',
            );
          });
        }
      } catch (error) {
        getLogger().error(
          { err: error, fileId: file.id },
          '[CleanupService] Failed to delete orphaned file record',
        );
      }
    }

    return {
      deletedCount: deletedFileIds.length,
      deletedFileIds,
    };
  }

  /**
   * Memvalidasi jumlah hari retensi log (default 30 hari, minimal 7 hari).
   * Query eksplisit di bawah 7 hari ditolak dengan HTTP 400 untuk mencegah
   * terhapusnya log operasional & IoT tap berjalan secara tidak sengaja.
   */
  public resolveLogRetentionDays(rawDays?: unknown): number {
    if (rawDays !== undefined && rawDays !== null && String(rawDays).trim() !== '') {
      if (typeof rawDays !== 'string' && typeof rawDays !== 'number') {
        throw new AppError(400, `Parameter retentionDays minimal ${MIN_LOG_RETENTION_DAYS} hari.`);
      }
      const parsed = Number(rawDays);
      if (!Number.isInteger(parsed) || parsed < MIN_LOG_RETENTION_DAYS) {
        throw new AppError(400, `Parameter retentionDays minimal ${MIN_LOG_RETENTION_DAYS} hari.`);
      }
      return parsed;
    }

    const envRaw =
      typeof process !== 'undefined' ? process.env?.LOG_RETENTION_DAYS?.trim() : undefined;
    if (envRaw) {
      const parsedEnv = Number(envRaw);
      if (Number.isInteger(parsedEnv) && parsedEnv >= MIN_LOG_RETENTION_DAYS) {
        return parsedEnv;
      }
    }

    return DEFAULT_LOG_RETENTION_DAYS;
  }

  private async pruneModelInBatches(
    delegate: PrunableLogDelegate,
    where: Record<string, unknown>,
    batchSize: number,
    maxBatches: number,
  ): Promise<{ deletedCount: number; hasMore: boolean }> {
    let deletedCount = 0;
    let batches = 0;

    while (batches < maxBatches) {
      const rows = await delegate.findMany({
        where,
        select: { id: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: batchSize,
      });

      if (rows.length === 0) {
        return { deletedCount, hasMore: false };
      }

      const ids = rows.map((row) => row.id);
      const result = await delegate.deleteMany({
        where: { id: { in: ids } },
      });
      deletedCount += result.count;
      batches += 1;

      if (rows.length < batchSize) {
        return { deletedCount, hasMore: false };
      }
    }

    const remaining = await delegate.findMany({
      where,
      select: { id: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 1,
    });
    return { deletedCount, hasMore: remaining.length > 0 };
  }

  /**
   * Menghitung jumlah log & token usang yang melewati masa retensi tanpa memodifikasi database.
   */
  public async previewLogRetention(
    retentionDaysInput?: unknown,
    now = new Date(),
  ): Promise<LogRetentionPreviewResult> {
    const retentionDays = this.resolveLogRetentionDays(retentionDaysInput);
    const cutoffDate = new Date(now.getTime() - retentionDays * DAY_MS);
    const filters = buildLogRetentionFilters(cutoffDate);

    const [iotAttendanceLogs, auditLogs, activityLogs, refreshTokens] = await Promise.all([
      prisma.iotAttendanceLog.count({ where: filters.iotAttendanceLog }),
      prisma.auditLog.count({ where: filters.auditLog }),
      prisma.activityLog.count({ where: filters.activityLog }),
      prisma.refreshToken.count({ where: filters.refreshToken }),
    ]);

    return {
      retentionDays,
      cutoffDate,
      eligible: {
        iotAttendanceLogs,
        auditLogs,
        activityLogs,
        refreshTokens,
        total: iotAttendanceLogs + auditLogs + activityLogs + refreshTokens,
      },
    };
  }

  /**
   * Menghapus log database yang berusia lebih dari `retentionDays` (default 30 hari) secara bertahap:
   * `IotAttendanceLog`, `AuditLog`, `ActivityLog`, serta `RefreshToken` kedaluwarsa/dicabut.
   * `AttendanceLog` (GPS harian peserta) sengaja dipertahankan hingga arsip alumni 60 hari.
   */
  public async pruneExpiredLogs(options?: {
    retentionDays?: unknown;
    actorUserId?: string;
    batchSize?: number;
    maxBatchesPerTable?: number;
    now?: Date;
  }): Promise<LogRetentionCleanupResult> {
    const retentionDays = this.resolveLogRetentionDays(options?.retentionDays);
    const now = options?.now ?? new Date();
    const cutoffDate = new Date(now.getTime() - retentionDays * DAY_MS);
    const batchSize = Math.max(1, Math.floor(options?.batchSize ?? DEFAULT_LOG_PRUNE_BATCH_SIZE));
    const maxBatches = Math.max(
      1,
      Math.floor(options?.maxBatchesPerTable ?? DEFAULT_LOG_PRUNE_MAX_BATCHES),
    );
    const filters = buildLogRetentionFilters(cutoffDate);

    const iotRes = await this.pruneModelInBatches(
      prisma.iotAttendanceLog as unknown as PrunableLogDelegate,
      filters.iotAttendanceLog,
      batchSize,
      maxBatches,
    );
    const auditRes = await this.pruneModelInBatches(
      prisma.auditLog as unknown as PrunableLogDelegate,
      filters.auditLog,
      batchSize,
      maxBatches,
    );
    const activityRes = await this.pruneModelInBatches(
      prisma.activityLog as unknown as PrunableLogDelegate,
      filters.activityLog,
      batchSize,
      maxBatches,
    );
    const refreshRes = await this.pruneModelInBatches(
      prisma.refreshToken as unknown as PrunableLogDelegate,
      filters.refreshToken,
      batchSize,
      maxBatches,
    );

    const deleted = {
      iotAttendanceLogs: iotRes.deletedCount,
      auditLogs: auditRes.deletedCount,
      activityLogs: activityRes.deletedCount,
      refreshTokens: refreshRes.deletedCount,
    };
    const totalDeleted =
      deleted.iotAttendanceLogs + deleted.auditLogs + deleted.activityLogs + deleted.refreshTokens;
    const hasMore = iotRes.hasMore || auditRes.hasMore || activityRes.hasMore || refreshRes.hasMore;

    let auditSummaryRecorded = false;
    if (
      totalDeleted > 0 &&
      (prisma as unknown as { auditLog?: { create?: unknown } }).auditLog?.create
    ) {
      try {
        await createAuditLog(prisma, {
          userId: options?.actorUserId ?? null,
          module: 'CLEANUP',
          action: 'PRUNE_EXPIRED_LOGS',
          tableName: 'logs_retention',
          newData: {
            retentionDays,
            cutoffAt: cutoffDate.toISOString(),
            deleted,
            totalDeleted,
            hasMore,
            preservedTables: ['attendance_logs'],
          },
        });
        auditSummaryRecorded = true;
      } catch (auditErr) {
        getLogger().warn(
          { err: auditErr },
          '[CleanupService] Gagal mencatat ringkasan AuditLog pembersihan log',
        );
      }
    }

    return {
      retentionDays,
      cutoffDate,
      deleted,
      totalDeleted,
      hasMore,
      auditSummaryRecorded,
    };
  }
}

export default new CleanupService();
