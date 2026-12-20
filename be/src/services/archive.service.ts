import { AppError, NotFoundError } from '@/http/error';
import { invalidateAuthUserCache } from '@/middlewares/auth';
import { buildFrontendUrl, emailService, formatDateId } from '@/services/email.service';
import evaluationService from '@/services/evaluation.service';
import FileService from '@/services/file.service';
import notificationService from '@/services/notification.service';
import {
  ARCHIVE_INACTIVITY_DAYS,
  type AlumniResumeRow,
  type ArchiveAnalyticsSummary,
  type ArchiveBatchResult,
  type ArchiveCandidatePreviewItem,
  type ArchiveListQuery,
  type ArchivePreviewResult,
  type ArchiveTriggerType,
  type ArchivedAttendanceSummary,
  type DepartmentArchiveStat,
  type InstitutionArchiveStat,
  type OfficeArchiveStat,
  type YearArchiveStat,
} from '@/types/archive.types';
import { InternshipStatus } from '@/types/internship.types';
import { createAuditLog } from '@/utils/audit.util';
import { generateEmailHtml } from '@/utils/email-template.util';
import { styleExcelHeaderRow } from '@/utils/excel-export.util';
import { getLogger } from '@/utils/logger';
import type { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import prisma from '../../prisma/client';

const DAY_MS = 24 * 60 * 60 * 1000;

const FINISHED_STATUSES = [
  InternshipStatus.COMPLETED,
  InternshipStatus.CERTIFICATE_GENERATED,
  InternshipStatus.ARCHIVED,
];

interface AttendanceRowLike {
  attendanceDate: Date | null;
  attendanceStatus: string | null;
  checkInStatus: string | null;
  checkInAt: Date | null;
  checkOutAt: Date | null;
}

class ArchiveService {
  /** Menghitung durasi magang dalam hari kalender (inklusif) dan bulan terbulatkan. */
  public calculateDurationMetrics(
    startDate?: Date | null,
    endDate?: Date | null,
  ): {
    durationDays: number;
    durationMonths: number;
  } {
    if (!startDate || !endDate) {
      return { durationDays: 0, durationMonths: 0 };
    }
    const diffMs = Math.max(0, endDate.getTime() - startDate.getTime());
    const durationDays = Math.floor(diffMs / DAY_MS) + 1;
    const durationMonths = Math.max(1, Math.round((durationDays / 30) * 10) / 10);
    return { durationDays, durationMonths };
  }

  /** Menghitung ringkasan angka kehadiran dari baris Attendance sebelum dihapus permanen. */
  public computeAttendanceSummary(
    attendances: AttendanceRowLike[],
    startDate?: Date | null,
    endDate?: Date | null,
    referenceDate = new Date(),
  ): ArchivedAttendanceSummary {
    let totalWorkdays = 0;
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let invalidCount = 0;
    let pendingReviewCount = 0;

    for (const row of attendances) {
      const status = row.attendanceStatus;
      if (status === 'WEEKEND' || status === 'HOLIDAY') continue;

      if (
        endDate &&
        row.attendanceDate &&
        row.attendanceDate > endDate &&
        !row.checkInAt &&
        !row.checkOutAt
      ) {
        continue;
      }

      totalWorkdays += 1;
      switch (status) {
        case 'PRESENT':
          presentCount += 1;
          break;
        case 'LATE':
          lateCount += 1;
          break;
        case 'COMPLETED':
          if (row.checkInStatus === 'LATE') {
            lateCount += 1;
          } else {
            presentCount += 1;
          }
          break;
        case 'ABSENT':
          absentCount += 1;
          break;
        case 'INVALID':
          invalidCount += 1;
          break;
        case 'PENDING_REVIEW':
          pendingReviewCount += 1;
          break;
        default:
          break;
      }
    }

    const attended = presentCount + lateCount;
    const attendanceRatePercent =
      totalWorkdays > 0 ? Math.round((attended / totalWorkdays) * 10000) / 100 : 0;
    const { durationDays } = this.calculateDurationMetrics(startDate, endDate);

    return {
      totalWorkdays,
      presentCount,
      lateCount,
      absentCount,
      invalidCount,
      pendingReviewCount,
      attendanceRatePercent,
      durationDays,
      capturedAt: referenceDate.toISOString(),
    };
  }

  /** Memparse ringkasan kehadiran tersimpan dari JSON kolom archivedAttendanceSummary. */
  public parseArchivedAttendanceSummary(
    raw: unknown,
    fallbackAttendances: AttendanceRowLike[],
    startDate?: Date | null,
    endDate?: Date | null,
  ): ArchivedAttendanceSummary {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      if (typeof obj.totalWorkdays === 'number') {
        const { durationDays } = this.calculateDurationMetrics(startDate, endDate);
        return {
          totalWorkdays: Number(obj.totalWorkdays) || 0,
          presentCount: Number(obj.presentCount) || 0,
          lateCount: Number(obj.lateCount) || 0,
          absentCount: Number(obj.absentCount) || 0,
          invalidCount: Number(obj.invalidCount) || 0,
          pendingReviewCount: Number(obj.pendingReviewCount) || 0,
          attendanceRatePercent: Number(obj.attendanceRatePercent) || 0,
          durationDays:
            typeof obj.durationDays === 'number' && obj.durationDays > 0
              ? obj.durationDays
              : durationDays,
          capturedAt:
            typeof obj.capturedAt === 'string' ? obj.capturedAt : new Date().toISOString(),
        };
      }
    }
    return this.computeAttendanceSummary(fallbackAttendances, startDate, endDate);
  }

  private resolveLastActivityDate(
    user?: { lastActiveAt?: Date | null; lastLoginAt?: Date | null } | null,
    internship?: { completedAt?: Date | null; actualEndDate?: Date | null } | null,
  ): Date | null {
    return (
      user?.lastActiveAt ??
      user?.lastLoginAt ??
      internship?.completedAt ??
      internship?.actualEndDate ??
      null
    );
  }

  private isEvaluationReady(
    evaluation: { status?: string | null } | null | undefined,
    trigger: ArchiveTriggerType,
  ): boolean {
    if (trigger === 'MANUAL_HR') {
      // Manual archive membolehkan status selesai yang belum punya evaluasi,
      // namun tetap memblokir evaluasi DRAFT/REVISION_REQUIRED agar nilai disiplin tidak hilang.
      return !evaluation || evaluation.status === 'FINAL';
    }
    return Boolean(evaluation && evaluation.status === 'FINAL');
  }

  /**
   * Mengarsipkan 1 internship selesai ke Mode Alumni Ringkas secara atomik:
   * - Menghitung & menyimpan snapshot ringkasan kehadiran
   * - Menghapus log absensi rinci, koreksi, orientasi, token sesi & lampiran pendaftaran lama
   * - Mempertahankan akun User (archivedAt), InternProfile/Institution, Mentor, Evaluation & Certificate QR
   */
  public async archiveSingleInternship(
    internshipId: string,
    options: {
      actorUserId: string | null;
      trigger: ArchiveTriggerType;
      referenceDate?: Date;
    },
  ): Promise<{
    internshipId: string;
    userId: string | null;
    purgedAttendanceRows: number;
    purgedFileCount: number;
    summary: ArchivedAttendanceSummary;
  }> {
    const referenceDate = options.referenceDate ?? new Date();

    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        evaluation: { select: { id: true, status: true, finalScore: true, grade: true } },
        certificate: {
          select: {
            id: true,
            fileId: true,
            fileDeletedAt: true,
            fileExpiresAt: true,
            certificateNumber: true,
            verificationToken: true,
          },
        },
        application: {
          select: {
            id: true,
            introductionLetterFileId: true,
            documents: { select: { id: true, fileId: true } },
          },
        },
        correctionRequests: { select: { id: true, evidenceFileId: true } },
        attendances: {
          select: {
            id: true,
            attendanceDate: true,
            attendanceStatus: true,
            checkInStatus: true,
            checkInAt: true,
            checkOutAt: true,
          },
        },
        internProfile: {
          select: {
            id: true,
            userId: true,
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                avatarFileId: true,
              },
            },
          },
        },
      },
    });

    if (!internship) {
      throw new NotFoundError('Internship tidak ditemukan.');
    }

    if (internship.status === InternshipStatus.ARCHIVED || internship.archivedAt) {
      throw new AppError(409, 'Internship ini sudah berada dalam status arsip.');
    }

    if (
      internship.status !== InternshipStatus.COMPLETED &&
      internship.status !== InternshipStatus.CERTIFICATE_GENERATED
    ) {
      throw new AppError(
        400,
        'Hanya magang berstatus COMPLETED atau CERTIFICATE_GENERATED yang dapat diarsipkan.',
      );
    }

    if (!this.isEvaluationReady(internship.evaluation, options.trigger)) {
      throw new AppError(
        400,
        'Evaluasi supervisor belum berstatus FINAL. Selesaikan penilaian agar nilai disiplin tidak hilang saat data absensi dihapus.',
      );
    }

    const summary = this.computeAttendanceSummary(
      internship.attendances,
      internship.actualStartDate,
      internship.actualEndDate,
      referenceDate,
    );

    const internUser = internship.internProfile?.user ?? null;
    const internUserId = internUser?.id ?? null;

    // Kumpulkan file lampiran lama yang aman untuk dipurge (JANGAN sentuh avatar atau file sertifikat aktif)
    const candidateFileIds = new Set<string>();
    if (internship.application?.introductionLetterFileId) {
      candidateFileIds.add(internship.application.introductionLetterFileId);
    }
    for (const doc of internship.application?.documents ?? []) {
      if (doc.fileId) candidateFileIds.add(doc.fileId);
    }
    for (const corr of internship.correctionRequests ?? []) {
      if (corr.evidenceFileId) candidateFileIds.add(corr.evidenceFileId);
    }

    if (internUser?.avatarFileId) {
      candidateFileIds.delete(internUser.avatarFileId);
    }
    const certFileId = internship.certificate?.fileId;
    if (certFileId && !internship.certificate?.fileDeletedAt) {
      candidateFileIds.delete(certFileId);
    }

    const purgedAttendanceRows = internship.attendances.length;

    await prisma.$transaction(async (tx) => {
      // Guard atomik transisi status agar bebas race-condition double archive
      const transition = await tx.internship.updateMany({
        where: {
          id: internshipId,
          archivedAt: null,
          status: {
            in: [InternshipStatus.COMPLETED, InternshipStatus.CERTIFICATE_GENERATED],
          },
        },
        data: {
          status: InternshipStatus.ARCHIVED,
          archivedAt: referenceDate,
          archiveTrigger: options.trigger,
          archivedAttendanceSummary: summary as unknown as Prisma.InputJsonValue,
        },
      });

      if (transition.count === 0) {
        throw new AppError(
          409,
          'Internship sudah diarsipkan oleh proses lain atau tidak lagi memenuhi syarat.',
        );
      }

      // 1. Hapus seluruh data absensi rinci & log turunannya
      await tx.attendanceCorrectionRequest.deleteMany({ where: { internshipId } });
      await tx.attendanceViolation.deleteMany({ where: { attendance: { internshipId } } });
      await tx.attendanceOverride.deleteMany({ where: { attendance: { internshipId } } });
      await tx.attendanceLog.deleteMany({ where: { attendance: { internshipId } } });
      await tx.attendance.deleteMany({ where: { internshipId } });

      // 2. Hapus riwayat orientasi (boolean onboardingCompleted tetap utuh di Internship)
      await tx.onboardingHistory.deleteMany({ where: { internshipId } });

      // 3. Lepas file lampiran pendaftaran lama agar File bisa dibersihkan dari DB & R2
      if (internship.applicationId) {
        await tx.applicationDocument.deleteMany({
          where: { applicationId: internship.applicationId },
        });
        await tx.internshipApplication.update({
          where: { id: internship.applicationId },
          data: { introductionLetterFileId: null },
        });
      }

      // 4. Tandai akun intern sebagai arsip (mode baca-saja) jika tidak punya magang aktif lainnya
      if (internUserId) {
        const remainingNonArchived = await tx.internship.count({
          where: {
            id: { not: internshipId },
            internProfile: { userId: internUserId },
            status: { not: InternshipStatus.ARCHIVED },
          },
        });

        if (remainingNonArchived === 0) {
          await tx.user.update({
            where: { id: internUserId },
            data: { archivedAt: referenceDate },
          });

          if (options.trigger === 'CRON_60D') {
            await tx.refreshToken.deleteMany({ where: { userId: internUserId } });
            await tx.notificationRead.deleteMany({ where: { userId: internUserId } });
            await tx.pushSubscription.deleteMany({ where: { userId: internUserId } });
          }
        }
      }

      // 5. Catat status history & audit log (BR-RETENTION-002 & 05-state-machine.md)
      await tx.internshipStatusHistory.create({
        data: {
          internshipId,
          oldStatus: internship.status,
          newStatus: InternshipStatus.ARCHIVED,
          changedById: options.actorUserId,
          notes:
            options.trigger === 'CRON_60D'
              ? `Diarsipkan otomatis (inaktif >= ${ARCHIVE_INACTIVITY_DAYS} hari): ${purgedAttendanceRows} baris absensi & ${candidateFileIds.size} lampiran diringkas`
              : `Diarsipkan oleh Admin HR: ${purgedAttendanceRows} baris absensi & ${candidateFileIds.size} lampiran diringkas`,
        },
      });

      if ((tx as { auditLog?: { create?: unknown } }).auditLog?.create) {
        await createAuditLog(tx, {
          userId: options.actorUserId,
          module: 'ARCHIVE',
          action: 'ARCHIVE_ALUMNI',
          tableName: 'internships',
          recordId: internshipId,
          oldData: {
            status: internship.status,
            attendanceRowsCount: purgedAttendanceRows,
          },
          newData: {
            status: InternshipStatus.ARCHIVED,
            archiveTrigger: options.trigger,
            archivedAt: referenceDate.toISOString(),
            purgedFileCount: candidateFileIds.size,
            attendanceSummary: summary as unknown as Prisma.InputJsonValue,
          },
        });
      }
    });

    if (internUserId) {
      invalidateAuthUserCache(internUserId);
    }

    // Hapus file fisik lama di R2 + row File yang sudah tidak direferensikan di luar transaksi DB
    let purgedFileCount = 0;
    for (const fileId of candidateFileIds) {
      try {
        await FileService.removeIfUnreferenced(fileId);
        purgedFileCount += 1;
      } catch (err) {
        getLogger().warn(
          { err, fileId, internshipId },
          '[archive] Failed removing attachment file after archive',
        );
      }
    }

    // Notifikasi & email informasi mode baca-saja ke alumni (saat dipicu cron 60 hari)
    if (options.trigger === 'CRON_60D' && internUserId) {
      await notificationService
        .send(null, {
          userIds: [internUserId],
          typeCode: 'INTERNSHIP_ARCHIVED',
          title: 'Akun Magang Anda Masuk Mode Arsip Alumni',
          message:
            'Data absensi harian & lampiran lama telah diringkas otomatis setelah 60 hari tidak aktif pasca-magang. Resume magang & verifikasi QR sertifikat Anda tetap aktif selamanya.',
        })
        .catch(() => null);

      if (internUser?.email) {
        const html = generateEmailHtml({
          recipientName: internUser.fullName || 'Alumni Magang PLN',
          title: 'Arsip Akun & Resume Alumni Magang SIMAD',
          bodyText:
            'Karena akun Anda tidak dibuka selama lebih dari 60 hari setelah magang selesai, sistem telah meringkas log absensi harian dan lampiran pendaftaran lama Anda untuk optimisasi kapasitas sistem.',
          badge: { text: 'Mode Baca-Saja Aktif', tone: 'info' },
          details: [
            {
              label: 'Nomor Sertifikat',
              value: internship.certificate?.certificateNumber ?? '-',
              highlight: true,
            },
            {
              label: 'Kode Verifikasi QR',
              value: internship.certificate?.verificationToken ?? '-',
            },
            {
              label: 'Tanggal Diarsipkan',
              value: formatDateId(referenceDate),
            },
          ],
          buttonText: 'Lihat Resume Alumni',
          buttonUrl: buildFrontendUrl('/intern/dashboard'),
          expiryText:
            'Data resume magang dan verifikasi QR Code sertifikat tetap tersimpan permanen.',
          note: 'Anda tetap dapat login ke SIMAD kapan saja dalam mode baca-saja untuk melihat resume magang dan kode verifikasi sertifikat.',
        });

        await emailService
          .sendEmail({
            to: internUser.email,
            subject: '[SIMAD PLN] Pemberitahuan Mode Arsip Alumni Magang',
            html,
          })
          .catch(() => null);
      }
    }

    return {
      internshipId,
      userId: internUserId,
      purgedAttendanceRows,
      purgedFileCount,
      summary,
    };
  }

  /** Memeriksa seluruh magang selesai yang inaktif >= 60 hari sebelum eksekusi arsip. */
  public async previewEligibleArchives(referenceDate = new Date()): Promise<ArchivePreviewResult> {
    const cutoffDate = new Date(referenceDate.getTime() - ARCHIVE_INACTIVITY_DAYS * DAY_MS);

    const rawCandidates = await prisma.internship.findMany({
      where: {
        archivedAt: null,
        status: {
          in: [InternshipStatus.COMPLETED, InternshipStatus.CERTIFICATE_GENERATED],
        },
        internProfile: {
          is: {
            deletedAt: null,
            user: { is: { deletedAt: null } },
          },
        },
      },
      include: {
        evaluation: { select: { status: true } },
        application: {
          select: {
            introductionLetterFileId: true,
            _count: { select: { documents: true } },
          },
        },
        internProfile: {
          select: {
            institution: { select: { name: true } },
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                lastLoginAt: true,
                lastActiveAt: true,
              },
            },
          },
        },
        _count: {
          select: {
            attendances: true,
            correctionRequests: true,
          },
        },
      },
      orderBy: { actualEndDate: 'asc' },
    });

    const candidates: ArchiveCandidatePreviewItem[] = [];
    let readyCount = 0;
    let skippedPendingEvaluationCount = 0;

    for (const item of rawCandidates) {
      const user = item.internProfile?.user;
      if (!user) continue;

      const lastActivity = this.resolveLastActivityDate(user, item);
      if (!lastActivity || lastActivity > cutoffDate) {
        continue;
      }

      const daysInactive = Math.floor(
        Math.max(0, referenceDate.getTime() - lastActivity.getTime()) / DAY_MS,
      );
      const isReady = this.isEvaluationReady(item.evaluation, 'CRON_60D');
      if (isReady) {
        readyCount += 1;
      } else {
        skippedPendingEvaluationCount += 1;
      }

      const attachmentFilesCount =
        (item.application?.introductionLetterFileId ? 1 : 0) +
        (item.application?._count?.documents ?? 0);

      candidates.push({
        internshipId: item.id,
        userId: user.id,
        fullName: user.fullName,
        email: user.email,
        institutionName: item.internProfile?.institution?.name ?? '-',
        lastActivityAt: lastActivity.toISOString(),
        daysInactive,
        evaluationStatus: item.evaluation?.status ?? null,
        attendanceRowsCount: item._count.attendances,
        attachmentFilesCount,
        eligibleReason: isReady ? 'READY' : 'PENDING_EVALUATION',
      });
    }

    return {
      inactivityThresholdDays: ARCHIVE_INACTIVITY_DAYS,
      checkedAt: referenceDate.toISOString(),
      eligibleCount: candidates.length,
      readyCount,
      skippedPendingEvaluationCount,
      candidates,
    };
  }

  /**
   * Menjalankan job arsip otomatis untuk seluruh kandidat inaktif >= 60 hari
   * (atau target tunggal jika `internshipId` diberikan).
   */
  public async runAutoArchiveJob(
    referenceDate = new Date(),
    options: {
      actorUserId?: string | null;
      trigger?: ArchiveTriggerType;
      limit?: number;
      internshipId?: string;
    } = {},
  ): Promise<ArchiveBatchResult> {
    const trigger: ArchiveTriggerType = options.trigger ?? 'CRON_60D';

    if (options.internshipId) {
      const res = await this.archiveSingleInternship(options.internshipId, {
        actorUserId: options.actorUserId ?? null,
        trigger: options.trigger ?? 'MANUAL_HR',
        referenceDate,
      });
      return {
        eligibleCount: 1,
        archivedCount: 1,
        skippedPendingEvaluationCount: 0,
        purgedAttendanceRows: res.purgedAttendanceRows,
        purgedFileCount: res.purgedFileCount,
        failedCount: 0,
        archivedIds: [res.internshipId],
      };
    }

    const preview = await this.previewEligibleArchives(referenceDate);
    const readyList = preview.candidates.filter((c) => c.eligibleReason === 'READY');
    const slice =
      options.limit && options.limit > 0 ? readyList.slice(0, options.limit) : readyList;

    let archivedCount = 0;
    let purgedAttendanceRows = 0;
    let purgedFileCount = 0;
    let failedCount = 0;
    const archivedIds: string[] = [];

    for (const candidate of slice) {
      try {
        const res = await this.archiveSingleInternship(candidate.internshipId, {
          actorUserId: options.actorUserId ?? null,
          trigger,
          referenceDate,
        });
        archivedCount += 1;
        purgedAttendanceRows += res.purgedAttendanceRows;
        purgedFileCount += res.purgedFileCount;
        archivedIds.push(res.internshipId);
      } catch (err) {
        failedCount += 1;
        getLogger().error(
          { err, internshipId: candidate.internshipId },
          '[archive] Failed archiving eligible internship',
        );
      }
    }

    return {
      eligibleCount: preview.eligibleCount,
      archivedCount,
      skippedPendingEvaluationCount: preview.skippedPendingEvaluationCount,
      purgedAttendanceRows,
      purgedFileCount,
      failedCount,
      archivedIds,
    };
  }

  /** Membangun klausa `where` bersama agar analytics summary, tabel alumni, dan Excel selalu konsisten. */
  private buildFinishedWhere(query: ArchiveListQuery): Prisma.InternshipWhereInput {
    const statusFilter =
      query.status && query.status !== 'ALL_FINISHED' && query.status !== 'ELIGIBLE_CRON'
        ? [query.status]
        : FINISHED_STATUSES;

    const where: Prisma.InternshipWhereInput = {
      status: { in: statusFilter },
    };

    if (query.status === 'ELIGIBLE_CRON') {
      const cutoff = new Date(Date.now() - ARCHIVE_INACTIVITY_DAYS * DAY_MS);
      where.archivedAt = null;
      where.status = {
        in: [InternshipStatus.COMPLETED, InternshipStatus.CERTIFICATE_GENERATED],
      };
      where.internProfile = {
        is: {
          user: {
            is: {
              OR: [
                { lastActiveAt: { lte: cutoff } },
                { lastActiveAt: null, lastLoginAt: { lte: cutoff } },
              ],
            },
          },
        },
      };
    }

    if (query.officeLocationId) {
      where.officeLocationId = query.officeLocationId;
    }
    if (query.departmentId) {
      where.departmentId = query.departmentId;
    }

    if (query.year && !Number.isNaN(Number(query.year))) {
      const yearNum = Number(query.year);
      const startOfYear = new Date(Date.UTC(yearNum, 0, 1));
      const endOfYear = new Date(Date.UTC(yearNum, 11, 31, 23, 59, 59, 999));
      where.OR = [
        { actualEndDate: { gte: startOfYear, lte: endOfYear } },
        { actualEndDate: null, actualStartDate: { gte: startOfYear, lte: endOfYear } },
      ];
    }

    const profileWhere: Prisma.InternProfileWhereInput = {};
    if (query.institutionId) {
      profileWhere.institutionId = query.institutionId;
    }
    if (query.educationLevelId) {
      profileWhere.institution = { is: { educationLevelId: query.educationLevelId } };
    }
    if (Object.keys(profileWhere).length > 0) {
      where.internProfile = {
        is: {
          ...(where.internProfile?.is ?? {}),
          ...profileWhere,
        },
      };
    }

    if (query.grade) {
      where.evaluation = { is: { grade: query.grade.toUpperCase() } };
    }

    const kw = query.keyword?.trim();
    if (kw) {
      const searchOr: Prisma.InternshipWhereInput[] = [
        { internProfile: { is: { studentNumber: { contains: kw, mode: 'insensitive' } } } },
        {
          internProfile: {
            is: { user: { is: { fullName: { contains: kw, mode: 'insensitive' } } } },
          },
        },
        {
          internProfile: { is: { user: { is: { email: { contains: kw, mode: 'insensitive' } } } } },
        },
        {
          internProfile: {
            is: { institution: { is: { name: { contains: kw, mode: 'insensitive' } } } },
          },
        },
        {
          internProfile: { is: { major: { is: { name: { contains: kw, mode: 'insensitive' } } } } },
        },
        { certificate: { is: { certificateNumber: { contains: kw, mode: 'insensitive' } } } },
        { certificate: { is: { verificationToken: { contains: kw, mode: 'insensitive' } } } },
        {
          supervisorAssignments: {
            some: { supervisor: { fullName: { contains: kw, mode: 'insensitive' } } },
          },
        },
      ];
      where.AND = Array.isArray(where.AND) ? [...where.AND, { OR: searchOr }] : [{ OR: searchOr }];
    }

    return where;
  }

  private mapInternshipToAlumniResume(item: any): AlumniResumeRow {
    const user = item.internProfile?.user ?? null;
    const institution = item.internProfile?.institution ?? null;
    const major = item.internProfile?.major ?? null;
    const activeSupervisor =
      item.supervisorAssignments?.[0]?.supervisor ?? item.evaluation?.supervisor ?? null;
    const { durationDays, durationMonths } = this.calculateDurationMetrics(
      item.actualStartDate,
      item.actualEndDate,
    );
    const attendanceSummary = this.parseArchivedAttendanceSummary(
      item.archivedAttendanceSummary,
      item.attendances ?? [],
      item.actualStartDate,
      item.actualEndDate,
    );
    const evalRow = item.evaluation ?? null;

    return {
      internshipId: item.id,
      userId: user?.id ?? null,
      status: item.status ?? InternshipStatus.COMPLETED,
      archivedAt: item.archivedAt ?? null,
      archiveTrigger: item.archiveTrigger ?? null,
      lastActiveAt: user?.lastActiveAt ?? user?.lastLoginAt ?? null,
      intern: {
        fullName: user?.fullName ?? '-',
        email: user?.email ?? '-',
        studentNumber: item.internProfile?.studentNumber ?? '-',
      },
      institution: {
        id: institution?.id ?? null,
        name: institution?.name ?? '-',
        shortName: institution?.shortName ?? null,
        educationLevel: institution?.educationLevel?.name ?? null,
        city: institution?.city ?? null,
      },
      major: {
        id: major?.id ?? null,
        name: major?.name ?? '-',
      },
      placement: {
        officeId: item.officeLocation?.id ?? null,
        officeName: item.officeLocation?.name ?? '-',
        departmentId: item.department?.id ?? null,
        departmentCode: item.department?.code ?? null,
        departmentName: item.department?.name ?? '-',
      },
      period: {
        startDate: item.actualStartDate ?? null,
        endDate: item.actualEndDate ?? null,
        durationDays,
        durationMonths,
      },
      mentor: {
        supervisorId: activeSupervisor?.id ?? null,
        supervisorName: activeSupervisor?.fullName ?? '-',
      },
      evaluation: evalRow
        ? {
            status: evalRow.status ?? null,
            disciplineScore:
              evalRow.disciplineScore !== null ? Number(evalRow.disciplineScore) : null,
            responsibilityScore:
              evalRow.responsibilityScore !== null ? Number(evalRow.responsibilityScore) : null,
            teamworkScore: evalRow.teamworkScore !== null ? Number(evalRow.teamworkScore) : null,
            communicationScore:
              evalRow.communicationScore !== null ? Number(evalRow.communicationScore) : null,
            technicalScore: evalRow.technicalScore !== null ? Number(evalRow.technicalScore) : null,
            initiativeScore:
              evalRow.initiativeScore !== null ? Number(evalRow.initiativeScore) : null,
            finalScore: evalRow.finalScore !== null ? Number(evalRow.finalScore) : null,
            grade: evalRow.grade ?? null,
            gradePredicate: evaluationService.getGradePredicate(evalRow.grade),
            comments: evalRow.comments ?? null,
          }
        : null,
      attendanceSummary,
      certificate: item.certificate
        ? {
            id: item.certificate.id,
            certificateNumber: item.certificate.certificateNumber ?? null,
            verificationToken: item.certificate.verificationToken ?? null,
            generatedAt: item.certificate.generatedAt ?? null,
          }
        : null,
    };
  }

  /**
   * 1. Agregasi statistik alumni & asal kampus/sekolah untuk HR Admin:
   *    "Berapa orang yang sudah magang?" & "Dari kampus/sekolah mana saja?"
   */
  public async getAnalyticsSummary(query: ArchiveListQuery = {}): Promise<ArchiveAnalyticsSummary> {
    const where = this.buildFinishedWhere(query);
    const cutoff = new Date(Date.now() - ARCHIVE_INACTIVITY_DAYS * DAY_MS);

    const rows = await prisma.internship.findMany({
      where,
      select: {
        id: true,
        status: true,
        archivedAt: true,
        completedAt: true,
        actualStartDate: true,
        actualEndDate: true,
        department: { select: { id: true, code: true, name: true } },
        officeLocation: { select: { id: true, name: true } },
        evaluation: { select: { finalScore: true, status: true } },
        internProfile: {
          select: {
            majorId: true,
            user: { select: { lastActiveAt: true, lastLoginAt: true } },
            institution: {
              select: {
                id: true,
                name: true,
                shortName: true,
                city: true,
                province: true,
                educationLevel: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    let archivedCount = 0;
    let eligibleForArchiveCount = 0;
    let scoreSum = 0;
    let scoreCount = 0;
    let durationSum = 0;
    let durationCount = 0;

    const uniqueMajors = new Set<string>();

    const instMap = new Map<
      string,
      {
        institutionId: string;
        institutionName: string;
        shortName: string | null;
        educationLevelName: string;
        city: string | null;
        province: string | null;
        alumniCount: number;
        archivedCount: number;
        majorIds: Set<string>;
        scoreSum: number;
        scoreCount: number;
        durationSum: number;
        durationCount: number;
        latestPeriodEnd: Date | null;
      }
    >();

    const deptMap = new Map<
      string,
      {
        departmentId: string;
        departmentCode: string;
        departmentName: string;
        alumniCount: number;
        archivedCount: number;
        scoreSum: number;
        scoreCount: number;
      }
    >();

    const officeMap = new Map<string, OfficeArchiveStat>();
    const yearMap = new Map<number, YearArchiveStat>();

    for (const r of rows) {
      const isArchived = r.status === InternshipStatus.ARCHIVED || Boolean(r.archivedAt);
      if (isArchived) archivedCount += 1;

      if (!isArchived) {
        const lastActivity = this.resolveLastActivityDate(r.internProfile?.user, r);
        if (lastActivity && lastActivity <= cutoff && r.evaluation?.status === 'FINAL') {
          eligibleForArchiveCount += 1;
        }
      }

      const finalScore = r.evaluation?.finalScore != null ? Number(r.evaluation.finalScore) : null;
      if (finalScore !== null && !Number.isNaN(finalScore)) {
        scoreSum += finalScore;
        scoreCount += 1;
      }

      const { durationDays } = this.calculateDurationMetrics(r.actualStartDate, r.actualEndDate);
      if (durationDays > 0) {
        durationSum += durationDays;
        durationCount += 1;
      }

      if (r.internProfile?.majorId) {
        uniqueMajors.add(r.internProfile.majorId);
      }

      // Aggregation by Institution
      const inst = r.internProfile?.institution;
      if (inst) {
        let entry = instMap.get(inst.id);
        if (!entry) {
          entry = {
            institutionId: inst.id,
            institutionName: inst.name ?? 'Tidak Diketahui',
            shortName: inst.shortName ?? null,
            educationLevelName: inst.educationLevel?.name ?? '-',
            city: inst.city ?? null,
            province: inst.province ?? null,
            alumniCount: 0,
            archivedCount: 0,
            majorIds: new Set<string>(),
            scoreSum: 0,
            scoreCount: 0,
            durationSum: 0,
            durationCount: 0,
            latestPeriodEnd: null,
          };
          instMap.set(inst.id, entry);
        }
        entry.alumniCount += 1;
        if (isArchived) entry.archivedCount += 1;
        if (r.internProfile?.majorId) entry.majorIds.add(r.internProfile.majorId);
        if (finalScore !== null && !Number.isNaN(finalScore)) {
          entry.scoreSum += finalScore;
          entry.scoreCount += 1;
        }
        if (durationDays > 0) {
          entry.durationSum += durationDays;
          entry.durationCount += 1;
        }
        if (
          r.actualEndDate &&
          (!entry.latestPeriodEnd || r.actualEndDate > entry.latestPeriodEnd)
        ) {
          entry.latestPeriodEnd = r.actualEndDate;
        }
      }

      // Aggregation by Department
      if (r.department) {
        let dEntry = deptMap.get(r.department.id);
        if (!dEntry) {
          dEntry = {
            departmentId: r.department.id,
            departmentCode: r.department.code,
            departmentName: r.department.name ?? r.department.code,
            alumniCount: 0,
            archivedCount: 0,
            scoreSum: 0,
            scoreCount: 0,
          };
          deptMap.set(r.department.id, dEntry);
        }
        dEntry.alumniCount += 1;
        if (isArchived) dEntry.archivedCount += 1;
        if (finalScore !== null && !Number.isNaN(finalScore)) {
          dEntry.scoreSum += finalScore;
          dEntry.scoreCount += 1;
        }
      }

      // Aggregation by Office
      if (r.officeLocation) {
        const oEntry = officeMap.get(r.officeLocation.id) ?? {
          officeLocationId: r.officeLocation.id,
          officeName: r.officeLocation.name ?? '-',
          alumniCount: 0,
          archivedCount: 0,
        };
        oEntry.alumniCount += 1;
        if (isArchived) oEntry.archivedCount += 1;
        officeMap.set(r.officeLocation.id, oEntry);
      }

      // Aggregation by Year
      const refDate = r.actualEndDate ?? r.actualStartDate;
      if (refDate) {
        const yr = refDate.getUTCFullYear();
        const yEntry = yearMap.get(yr) ?? { year: yr, alumniCount: 0, archivedCount: 0 };
        yEntry.alumniCount += 1;
        if (isArchived) yEntry.archivedCount += 1;
        yearMap.set(yr, yEntry);
      }
    }

    const byInstitution: InstitutionArchiveStat[] = Array.from(instMap.values())
      .map((entry) => ({
        institutionId: entry.institutionId,
        institutionName: entry.institutionName,
        shortName: entry.shortName,
        educationLevelName: entry.educationLevelName,
        city: entry.city,
        province: entry.province,
        alumniCount: entry.alumniCount,
        archivedCount: entry.archivedCount,
        majorsCount: entry.majorIds.size,
        averageScore:
          entry.scoreCount > 0 ? Math.round((entry.scoreSum / entry.scoreCount) * 10) / 10 : null,
        averageDurationDays:
          entry.durationCount > 0 ? Math.round(entry.durationSum / entry.durationCount) : 0,
        latestPeriodEnd: entry.latestPeriodEnd,
      }))
      .sort(
        (a, b) =>
          b.alumniCount - a.alumniCount || a.institutionName.localeCompare(b.institutionName),
      );

    const byDepartment: DepartmentArchiveStat[] = Array.from(deptMap.values())
      .map((d) => ({
        departmentId: d.departmentId,
        departmentCode: d.departmentCode,
        departmentName: d.departmentName,
        alumniCount: d.alumniCount,
        archivedCount: d.archivedCount,
        averageScore: d.scoreCount > 0 ? Math.round((d.scoreSum / d.scoreCount) * 10) / 10 : null,
      }))
      .sort((a, b) => b.alumniCount - a.alumniCount);

    const byOffice = Array.from(officeMap.values()).sort((a, b) => b.alumniCount - a.alumniCount);
    const byYear = Array.from(yearMap.values()).sort((a, b) => b.year - a.year);

    const totalAlumni = rows.length;

    return {
      totals: {
        totalAlumni,
        archivedCount,
        awaitingArchiveCount: Math.max(0, totalAlumni - archivedCount),
        eligibleForArchiveCount,
        uniqueInstitutionsCount: byInstitution.length,
        uniqueMajorsCount: uniqueMajors.size,
        averageFinalScore: scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : null,
        averageDurationDays: durationCount > 0 ? Math.round(durationSum / durationCount) : 0,
      },
      byInstitution,
      byDepartment,
      byOffice,
      byYear,
    };
  }

  /** 2. Daftar terpaginasi Resume Alumni Magang (kompatibel sebelum & sesudah absensi dihapus). */
  public async listAlumniResumes(query: ArchiveListQuery = {}): Promise<{
    data: AlumniResumeRow[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;
    const where = this.buildFinishedWhere(query);

    const [total, items] = await Promise.all([
      prisma.internship.count({ where }),
      prisma.internship.findMany({
        where,
        skip,
        take: limit,
        include: {
          department: { select: { id: true, code: true, name: true } },
          officeLocation: { select: { id: true, name: true } },
          certificate: {
            select: {
              id: true,
              certificateNumber: true,
              verificationToken: true,
              generatedAt: true,
            },
          },
          evaluation: {
            include: {
              supervisor: { select: { id: true, fullName: true } },
            },
          },
          supervisorAssignments: {
            include: {
              supervisor: { select: { id: true, fullName: true } },
            },
            orderBy: [{ isActive: 'desc' }, { assignedAt: 'desc' }],
            take: 1,
          },
          attendances: {
            select: {
              attendanceDate: true,
              attendanceStatus: true,
              checkInStatus: true,
              checkInAt: true,
              checkOutAt: true,
            },
          },
          internProfile: {
            select: {
              studentNumber: true,
              institution: {
                select: {
                  id: true,
                  name: true,
                  shortName: true,
                  city: true,
                  educationLevel: { select: { name: true } },
                },
              },
              major: { select: { id: true, name: true } },
              user: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                  lastActiveAt: true,
                  lastLoginAt: true,
                },
              },
            },
          },
        },
        orderBy: [{ archivedAt: 'desc' }, { actualEndDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    return {
      data: items.map((item) => this.mapInternshipToAlumniResume(item)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  /** 3. Ekspor Excel (.xlsx) 2 sheet: Resume Alumni Magang & Rekap Asal Kampus/Sekolah. */
  public async exportAlumniWorkbook(query: ArchiveListQuery = {}): Promise<Buffer> {
    const [summary, listRes] = await Promise.all([
      this.getAnalyticsSummary(query),
      this.listAlumniResumes({ ...query, page: 1, limit: 1000 }),
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SIMAD PT PLN (Persero)';
    workbook.created = new Date();

    // Sheet 1: Resume Alumni
    const alumniSheet = workbook.addWorksheet('Resume Alumni Magang');
    alumniSheet.columns = [
      { header: 'Nama Peserta', key: 'fullName', width: 26 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'NIM / NISN', key: 'studentNumber', width: 18 },
      { header: 'Jenjang', key: 'educationLevel', width: 12 },
      { header: 'Asal Kampus / Sekolah', key: 'institutionName', width: 32 },
      { header: 'Program Studi / Jurusan', key: 'majorName', width: 24 },
      { header: 'Kantor PLN', key: 'officeName', width: 24 },
      { header: 'Departemen', key: 'departmentName', width: 24 },
      { header: 'Tanggal Mulai', key: 'startDate', width: 15 },
      { header: 'Tanggal Selesai', key: 'endDate', width: 15 },
      { header: 'Durasi (Hari)', key: 'durationDays', width: 14 },
      { header: 'Mentor Pembimbing', key: 'mentorName', width: 24 },
      { header: 'Kehadiran (%)', key: 'attendanceRate', width: 15 },
      { header: 'Nilai Akhir', key: 'finalScore', width: 13 },
      { header: 'Predikat / Grade', key: 'grade', width: 22 },
      { header: 'Nomor Sertifikat', key: 'certificateNumber', width: 24 },
      { header: 'Kode QR Verifikasi', key: 'verificationToken', width: 20 },
      { header: 'Status', key: 'status', width: 18 },
    ];
    alumniSheet.getRow(1).font = { bold: true };

    for (const row of listRes.data) {
      alumniSheet.addRow({
        fullName: row.intern.fullName,
        email: row.intern.email,
        studentNumber: row.intern.studentNumber,
        educationLevel: row.institution.educationLevel ?? '-',
        institutionName: row.institution.name,
        majorName: row.major.name,
        officeName: row.placement.officeName,
        departmentName: row.placement.departmentName,
        startDate: formatDateId(row.period.startDate),
        endDate: formatDateId(row.period.endDate),
        durationDays: row.period.durationDays,
        mentorName: row.mentor.supervisorName,
        attendanceRate: `${row.attendanceSummary.attendanceRatePercent}%`,
        finalScore: row.evaluation?.finalScore ?? '-',
        grade: row.evaluation
          ? `${row.evaluation.grade ?? '-'} (${row.evaluation.gradePredicate})`
          : '-',
        certificateNumber: row.certificate?.certificateNumber ?? '-',
        verificationToken: row.certificate?.verificationToken ?? '-',
        status: row.status,
      });
    }

    // Sheet 2: Statistik Asal Kampus / Sekolah
    const campusSheet = workbook.addWorksheet('Rekap Kampus & Sekolah');
    campusSheet.columns = [
      { header: 'Nama Kampus / Sekolah', key: 'institutionName', width: 34 },
      { header: 'Jenjang', key: 'educationLevelName', width: 14 },
      { header: 'Kota / Kabupaten', key: 'city', width: 18 },
      { header: 'Provinsi', key: 'province', width: 18 },
      { header: 'Jumlah Alumni Magang', key: 'alumniCount', width: 22 },
      { header: 'Sudah Diarsipkan', key: 'archivedCount', width: 18 },
      { header: 'Jumlah Prodi/Jurusan', key: 'majorsCount', width: 20 },
      { header: 'Rata-rata Nilai Akhir', key: 'averageScore', width: 20 },
      { header: 'Rata-rata Durasi (Hari)', key: 'averageDurationDays', width: 22 },
    ];
    styleExcelHeaderRow(campusSheet);

    for (const inst of summary.byInstitution) {
      campusSheet.addRow({
        institutionName: inst.institutionName,
        educationLevelName: inst.educationLevelName,
        city: inst.city ?? '-',
        province: inst.province ?? '-',
        alumniCount: inst.alumniCount,
        archivedCount: inst.archivedCount,
        majorsCount: inst.majorsCount,
        averageScore: inst.averageScore ?? '-',
        averageDurationDays: inst.averageDurationDays,
      });
    }

    styleExcelHeaderRow(alumniSheet);
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}

export default new ArchiveService();
