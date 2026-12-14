import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import ExcelJS from 'exceljs';
import prisma from '../../prisma/client';
import app from '../app';
import { executeArchiveAlumniCron } from '../cron/archive.cron';
import type { AppError } from '../http/error';
import applicationService from '../services/application.service';
import archiveService from '../services/archive.service';
import attendanceService from '../services/attendance.service';
import cleanupService from '../services/cleanup.service';
import * as emailServiceModule from '../services/email.service';
import FileService from '../services/file.service';
import notificationService from '../services/notification.service';

function stubPrismaModel(
  modelName: 'internship' | 'internProfile' | 'user' | '$transaction',
  delegate: unknown,
  restorers: Array<() => void>,
) {
  const prismaRecord = prisma as unknown as Record<string, unknown>;
  const originalDelegate = prismaRecord[modelName];
  prismaRecord[modelName] = delegate;
  restorers.push(() => {
    prismaRecord[modelName] = originalDelegate;
  });
}

describe('Alumni Archive Automation (60-Day Inactivity), Storage Purge & Analytics', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  it('computes accurate compacted attendance summary & internship duration before log purge', () => {
    const start = new Date('2026-07-01T00:00:00.000Z');
    const end = new Date('2026-08-31T00:00:00.000Z');
    const duration = archiveService.calculateDurationMetrics(start, end);
    expect(duration.durationDays).toBe(62);
    expect(duration.durationMonths).toBe(2.1);

    const summary = archiveService.computeAttendanceSummary(
      [
        {
          attendanceDate: new Date('2026-07-01T00:00:00.000Z'),
          attendanceStatus: 'PRESENT',
          checkInStatus: 'ON_TIME',
          checkInAt: new Date(),
          checkOutAt: null,
        },
        {
          attendanceDate: new Date('2026-07-02T00:00:00.000Z'),
          attendanceStatus: 'COMPLETED',
          checkInStatus: 'LATE',
          checkInAt: new Date(),
          checkOutAt: new Date(),
        },
        {
          attendanceDate: new Date('2026-07-04T00:00:00.000Z'),
          attendanceStatus: 'WEEKEND',
          checkInStatus: null,
          checkInAt: null,
          checkOutAt: null,
        },
        {
          attendanceDate: new Date('2026-07-06T00:00:00.000Z'),
          attendanceStatus: 'ABSENT',
          checkInStatus: null,
          checkInAt: null,
          checkOutAt: null,
        },
      ],
      start,
      end,
    );

    expect(summary.totalWorkdays).toBe(3);
    expect(summary.presentCount).toBe(1);
    expect(summary.lateCount).toBe(1);
    expect(summary.absentCount).toBe(1);
    expect(summary.attendanceRatePercent).toBe(66.67);
    expect(summary.durationDays).toBe(62);
  });

  it('filters eligible 60-day inactive alumni cleanly and distinguishes non-FINAL evaluations', async () => {
    const now = new Date('2026-12-13T04:00:00.000Z');
    const daysAgo75 = new Date(now.getTime() - 75 * 24 * 60 * 60 * 1000);
    const daysAgo15 = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);

    stubPrismaModel(
      'internship',
      {
        findMany: async () => [
          {
            id: 'intern-ready',
            status: 'CERTIFICATE_GENERATED',
            archivedAt: null,
            completedAt: daysAgo75,
            actualEndDate: daysAgo75,
            evaluation: { status: 'FINAL' },
            application: { introductionLetterFileId: 'file-intro-1', _count: { documents: 1 } },
            internProfile: {
              institution: { name: 'Universitas Syiah Kuala' },
              user: {
                id: 'user-ready',
                fullName: 'Alya Fatin',
                email: 'alya@example.com',
                lastActiveAt: daysAgo75,
                lastLoginAt: daysAgo75,
              },
            },
            _count: { attendances: 44, correctionRequests: 1 },
          },
          {
            id: 'intern-active-recent',
            status: 'COMPLETED',
            archivedAt: null,
            completedAt: daysAgo75,
            actualEndDate: daysAgo75,
            evaluation: { status: 'FINAL' },
            application: null,
            internProfile: {
              institution: { name: 'Politeknik Negeri Lhokseumawe' },
              user: {
                id: 'user-recent',
                fullName: 'Reza',
                email: 'reza@example.com',
                lastActiveAt: daysAgo15, // recently opened app -> NOT eligible
                lastLoginAt: daysAgo75,
              },
            },
            _count: { attendances: 40, correctionRequests: 0 },
          },
          {
            id: 'intern-pending-eval',
            status: 'COMPLETED',
            archivedAt: null,
            completedAt: daysAgo75,
            actualEndDate: daysAgo75,
            evaluation: { status: 'DRAFT' }, // must wait for FINAL evaluation!
            application: null,
            internProfile: {
              institution: { name: 'SMKN 1 Banda Aceh' },
              user: {
                id: 'user-draft',
                fullName: 'Rina',
                email: 'rina@example.com',
                lastActiveAt: daysAgo75,
                lastLoginAt: daysAgo75,
              },
            },
            _count: { attendances: 30, correctionRequests: 0 },
          },
        ],
      },
      restorers,
    );

    const preview = await archiveService.previewEligibleArchives(now);

    expect(preview.inactivityThresholdDays).toBe(60);
    expect(preview.eligibleCount).toBe(2);
    expect(preview.readyCount).toBe(1);
    expect(preview.skippedPendingEvaluationCount).toBe(1);
    expect(preview.candidates[0]?.internshipId).toBe('intern-ready');
    expect(preview.candidates[0]?.attachmentFilesCount).toBe(2);
    expect(preview.candidates[1]?.eligibleReason).toBe('PENDING_EVALUATION');
  });

  it('archives completed internship atomically, deletes attendance & attachment files, and preserves resume & QR', async () => {
    const now = new Date('2026-12-13T04:00:00.000Z');
    const deletedOps: string[] = [];
    const removedFileIds: string[] = [];

    stubPrismaModel(
      'internship',
      {
        findUnique: async () => ({
          id: 'int-arch-1',
          applicationId: 'app-arch-1',
          status: 'CERTIFICATE_GENERATED',
          archivedAt: null,
          actualStartDate: new Date('2026-07-01T00:00:00.000Z'),
          actualEndDate: new Date('2026-08-31T00:00:00.000Z'),
          evaluation: { id: 'eval-1', status: 'FINAL', finalScore: 90, grade: 'A' },
          certificate: {
            id: 'cert-1',
            fileId: 'cert-pdf-active',
            fileDeletedAt: null,
            fileExpiresAt: new Date(now.getTime() + 5 * 86400000),
            certificateNumber: 'SIMAD/BNA/2026/001',
            verificationToken: 'SIMAD-ARCH-2026',
          },
          application: {
            id: 'app-arch-1',
            introductionLetterFileId: 'file-letter-old',
            documents: [{ id: 'doc-cv', fileId: 'file-cv-old' }],
          },
          correctionRequests: [{ id: 'corr-1', evidenceFileId: 'file-evidence-old' }],
          attendances: [
            {
              id: 'att-1',
              attendanceDate: new Date('2026-07-01T00:00:00.000Z'),
              attendanceStatus: 'PRESENT',
              checkInStatus: 'ON_TIME',
              checkInAt: new Date('2026-07-01T00:45:00.000Z'),
              checkOutAt: new Date('2026-07-01T10:00:00.000Z'),
            },
          ],
          internProfile: {
            id: 'prof-1',
            userId: 'user-alumni-1',
            user: {
              id: 'user-alumni-1',
              fullName: 'Dian Pertiwi',
              email: 'dian@example.com',
              avatarFileId: 'file-avatar-keep',
            },
          },
        }),
      },
      restorers,
    );

    stubPrismaModel(
      '$transaction',
      async (fn: unknown) => {
        const tx = {
          internship: {
            updateMany: async () => ({ count: 1 }),
            count: async () => 0,
          },
          attendanceCorrectionRequest: {
            deleteMany: async () => {
              deletedOps.push('attendanceCorrectionRequest');
              return { count: 1 };
            },
          },
          attendanceViolation: {
            deleteMany: async () => {
              deletedOps.push('attendanceViolation');
              return { count: 0 };
            },
          },
          attendanceOverride: {
            deleteMany: async () => {
              deletedOps.push('attendanceOverride');
              return { count: 0 };
            },
          },
          attendanceLog: {
            deleteMany: async () => {
              deletedOps.push('attendanceLog');
              return { count: 2 };
            },
          },
          attendance: {
            deleteMany: async () => {
              deletedOps.push('attendance');
              return { count: 1 };
            },
          },
          onboardingHistory: {
            deleteMany: async () => {
              deletedOps.push('onboardingHistory');
              return { count: 1 };
            },
          },
          applicationDocument: {
            deleteMany: async () => {
              deletedOps.push('applicationDocument');
              return { count: 1 };
            },
          },
          internshipApplication: {
            update: async () => {
              deletedOps.push('clearIntroLetter');
              return {};
            },
          },
          user: {
            update: async () => {
              deletedOps.push('markUserArchived');
              return {};
            },
          },
          refreshToken: {
            deleteMany: async () => {
              deletedOps.push('refreshToken');
              return { count: 1 };
            },
          },
          notificationRead: {
            deleteMany: async () => {
              deletedOps.push('notificationRead');
              return { count: 1 };
            },
          },
          pushSubscription: {
            deleteMany: async () => {
              deletedOps.push('pushSubscription');
              return { count: 1 };
            },
          },
          internshipStatusHistory: {
            create: async () => {
              deletedOps.push('statusHistory');
              return {};
            },
          },
          auditLog: {
            create: async () => {
              deletedOps.push('auditLog');
              return {};
            },
          },
        };
        return (fn as (t: typeof tx) => Promise<unknown>)(tx);
      },
      restorers,
    );

    const fileRemoveSpy = spyOn(FileService, 'removeIfUnreferenced').mockImplementation(
      async (fileId: string) => {
        removedFileIds.push(fileId);
      },
    );
    const notifySpy = spyOn(notificationService, 'send').mockResolvedValue({} as never);
    const emailSpy = spyOn(emailServiceModule.emailService, 'sendEmail').mockResolvedValue();
    restorers.push(
      () => fileRemoveSpy.mockRestore(),
      () => notifySpy.mockRestore(),
      () => emailSpy.mockRestore(),
    );

    const res = await archiveService.archiveSingleInternship('int-arch-1', {
      actorUserId: null,
      trigger: 'CRON_60D',
      referenceDate: now,
    });

    expect(res.purgedAttendanceRows).toBe(1);
    expect(res.purgedFileCount).toBe(3);
    expect(res.summary.attendanceRatePercent).toBe(100);
    expect(deletedOps).toContain('attendance');
    expect(deletedOps).toContain('attendanceLog');
    expect(deletedOps).toContain('applicationDocument');
    expect(deletedOps).toContain('clearIntroLetter');
    expect(deletedOps).toContain('markUserArchived');
    expect(deletedOps).toContain('auditLog');
    expect(removedFileIds).toEqual(['file-letter-old', 'file-cv-old', 'file-evidence-old']);
    // Must NEVER touch avatar or active certificate PDF
    expect(removedFileIds).not.toContain('file-avatar-keep');
    expect(removedFileIds).not.toContain('cert-pdf-active');
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(emailSpy).toHaveBeenCalledTimes(1);
  });

  it('enforces read-only alumni protection and keeps archived accounts safe from CleanupService', async () => {
    stubPrismaModel(
      'internProfile',
      {
        findUnique: async () => ({
          id: 'prof-arch',
          deletedAt: null,
          institutionId: 'inst-1',
          majorId: 'maj-1',
          studentNumber: '2208107010001',
          phone: '081234567890',
          user: { archivedAt: new Date() },
          internships: [{ id: 'int-arch' }],
          _count: { profileSkills: 2 },
        }),
      },
      restorers,
    );

    await expect(
      applicationService.create('user-arch', {
        officeLocationId: 'office-1',
        requestedStartDate: '2027-02-01',
        requestedEndDate: '2027-04-01',
        cvFileId: 'cv-1',
      }),
    ).rejects.toMatchObject({ status: 403 } satisfies Partial<AppError>);

    stubPrismaModel(
      'internship',
      {
        findFirst: async () => ({
          id: 'int-arch',
          status: 'ARCHIVED',
          archivedAttendanceSummary: {
            totalWorkdays: 40,
            presentCount: 38,
            lateCount: 2,
            absentCount: 0,
            invalidCount: 0,
            pendingReviewCount: 0,
            attendanceRatePercent: 100,
            durationDays: 60,
          },
        }),
      },
      restorers,
    );

    const historyRes = await attendanceService.getMyAttendance('user-arch', { page: 1, limit: 10 });
    expect(historyRes.data).toEqual([]);
    expect((historyRes as { isArchived?: boolean }).isArchived).toBe(true);

    // CleanupService query explicitly excludes archivedAt & ARCHIVED internships
    let capturedWhere = null as Record<string, unknown> | null;
    stubPrismaModel(
      'user',
      {
        findMany: async (args: { where: Record<string, unknown> }) => {
          capturedWhere = args.where;
          return [];
        },
      },
      restorers,
    );
    await cleanupService.getInactiveUsersCount(30);
    expect(capturedWhere?.archivedAt).toBeNull();
  });

  it('aggregates alumni & institutions and generates a valid 2-sheet Excel workbook', async () => {
    const sampleInternships = [
      {
        id: 'int-1',
        status: 'ARCHIVED',
        archivedAt: new Date('2026-12-01T00:00:00.000Z'),
        archiveTrigger: 'CRON_60D',
        completedAt: new Date('2026-09-01T00:00:00.000Z'),
        actualStartDate: new Date('2026-07-01T00:00:00.000Z'),
        actualEndDate: new Date('2026-08-31T00:00:00.000Z'),
        archivedAttendanceSummary: {
          totalWorkdays: 42,
          presentCount: 40,
          lateCount: 2,
          absentCount: 0,
          invalidCount: 0,
          pendingReviewCount: 0,
          attendanceRatePercent: 100,
          durationDays: 62,
          capturedAt: '2026-12-01T00:00:00.000Z',
        },
        department: { id: 'dept-1', code: 'TI', name: 'Teknologi Informasi' },
        officeLocation: { id: 'office-1', name: 'Kantor Wilayah Aceh' },
        certificate: {
          id: 'cert-1',
          certificateNumber: 'SIMAD/BNA/2026/001',
          verificationToken: 'SIMAD-UNIV-0001',
          generatedAt: new Date('2026-09-02T00:00:00.000Z'),
        },
        evaluation: {
          status: 'FINAL',
          disciplineScore: 95,
          responsibilityScore: 90,
          teamworkScore: 90,
          communicationScore: 88,
          technicalScore: 92,
          initiativeScore: 85,
          finalScore: 90,
          grade: 'A',
          comments: 'Sangat baik',
          supervisor: { id: 'sup-1', fullName: 'Bapak Budi' },
        },
        supervisorAssignments: [{ supervisor: { id: 'sup-1', fullName: 'Bapak Budi' } }],
        attendances: [],
        internProfile: {
          majorId: 'maj-1',
          studentNumber: '2208107010001',
          institution: {
            id: 'inst-usk',
            name: 'Universitas Syiah Kuala',
            shortName: 'USK',
            city: 'Banda Aceh',
            province: 'Aceh',
            educationLevel: { name: 'Perguruan Tinggi' },
          },
          major: { id: 'maj-1', name: 'Informatika' },
          user: {
            id: 'u-1',
            fullName: 'Mulia Andiki',
            email: 'mulia@usk.ac.id',
            lastActiveAt: new Date('2026-09-05T00:00:00.000Z'),
            lastLoginAt: new Date('2026-09-05T00:00:00.000Z'),
          },
        },
      },
    ];

    stubPrismaModel(
      'internship',
      {
        count: async () => 1,
        findMany: async () => sampleInternships,
      },
      restorers,
    );

    const summary = await archiveService.getAnalyticsSummary();
    expect(summary.totals.totalAlumni).toBe(1);
    expect(summary.totals.archivedCount).toBe(1);
    expect(summary.totals.uniqueInstitutionsCount).toBe(1);
    expect(summary.byInstitution[0]?.institutionName).toBe('Universitas Syiah Kuala');
    expect(summary.byInstitution[0]?.averageScore).toBe(90);

    const workbookBuf = await archiveService.exportAlumniWorkbook();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(workbookBuf as unknown as ArrayBuffer);
    expect(workbook.worksheets.map((w) => w.name)).toEqual([
      'Resume Alumni Magang',
      'Rekap Kampus & Sekolah',
    ]);
    expect(workbook.getWorksheet('Resume Alumni Magang')?.getRow(2).getCell(1).value).toBe(
      'Mulia Andiki',
    );
    expect(workbook.getWorksheet('Rekap Kampus & Sekolah')?.getRow(2).getCell(1).value).toBe(
      'Universitas Syiah Kuala',
    );
  });

  it('wires cron archive routes and overlap-safe cron execution', async () => {
    const previewSpy = spyOn(archiveService, 'previewEligibleArchives').mockResolvedValue({
      inactivityThresholdDays: 60,
      checkedAt: new Date().toISOString(),
      eligibleCount: 2,
      readyCount: 2,
      skippedPendingEvaluationCount: 0,
      candidates: [],
    });
    const runSpy = spyOn(archiveService, 'runAutoArchiveJob').mockResolvedValue({
      eligibleCount: 2,
      archivedCount: 2,
      skippedPendingEvaluationCount: 0,
      purgedAttendanceRows: 80,
      purgedFileCount: 4,
      failedCount: 0,
      archivedIds: ['i1', 'i2'],
    });
    const prevCron = process.env.CRON_SECRET;
    const prevInternal = process.env.INTERNAL_API_SECRET;
    process.env.CRON_SECRET = 'test-cron-secret';
    process.env.INTERNAL_API_SECRET = prevInternal || 'test-internal-key';
    const internalSecret = process.env.INTERNAL_API_SECRET;
    restorers.push(
      () => previewSpy.mockRestore(),
      () => runSpy.mockRestore(),
      () => {
        if (prevCron === undefined) Reflect.deleteProperty(process.env, 'CRON_SECRET');
        else process.env.CRON_SECRET = prevCron;
        if (prevInternal === undefined) {
          Reflect.deleteProperty(process.env, 'INTERNAL_API_SECRET');
        } else {
          process.env.INTERNAL_API_SECRET = prevInternal;
        }
      },
    );

    const previewRes = await app.handle(
      new Request('http://localhost/api/v1/cron/cleanup/archives/preview', {
        headers: {
          Authorization: 'Bearer test-cron-secret',
          'x-internal-api-key': internalSecret,
        },
      }),
    );
    expect(previewRes.status).toBe(200);
    const previewJson = (await previewRes.json()) as { data?: { readyCount?: number } };
    expect(previewJson.data?.readyCount).toBe(2);

    const runRes = await app.handle(
      new Request('http://localhost/api/v1/cron/cleanup/archives', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-cron-secret',
          'x-internal-api-key': internalSecret,
        },
      }),
    );
    expect(runRes.status).toBe(200);
    const runJson = (await runRes.json()) as { data?: { archivedCount?: number } };
    expect(runJson.data?.archivedCount).toBe(2);

    await executeArchiveAlumniCron();
    expect(runSpy).toHaveBeenCalledTimes(2);
  });
});
