import { createAuditLog } from '@/utils/audit.util';
import { getLogger } from '@/utils/logger';
import { deleteFromR2 } from '@/utils/r2-utils';
import prisma from '../../prisma/client';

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
}

export default new CleanupService();
