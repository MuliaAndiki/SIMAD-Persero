import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import prisma from '../../prisma/client';
import app from '../app';
import { DEFAULT_CERTIFICATE_LAYOUT, sanitizeLayout } from '../config/certificate.layout';
import { executeCertificateRetentionCron } from '../cron/certificate.cron';
import type { AppError } from '../http/error';
import certificateService from '../services/certificate.service';
import * as emailServiceModule from '../services/email.service';
import FileService from '../services/file.service';
import notificationService from '../services/notification.service';
import { generateCertificatePdf } from '../utils/pdf.util';
import { encodeQrMatrix, generatePersonalVerificationCode } from '../utils/qr.util';

function stubPrismaModel(
  modelName:
    | 'certificate'
    | 'certificateSetting'
    | 'certificateTemplate'
    | 'internship'
    | 'officeLocation'
    | 'file'
    | '$transaction',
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

describe('Certificate QR-only, personal verification code & 15-day R2 retention', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  it('generates personal codes without ambiguous characters and builds valid QR matrix', () => {
    const code = generatePersonalVerificationCode();
    expect(code).toMatch(
      /^SIMAD-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/,
    );
    expect(code.slice(6)).not.toMatch(/[01IO]/);

    const qr = encodeQrMatrix(`https://simad.pln.co.id/verify/${code}`);
    expect(qr.size).toBeGreaterThanOrEqual(21);
    expect(qr.modules.length).toBe(qr.size);

    // Finder pattern 7x7 corner top-left: outer border dark
    for (let i = 0; i < 7; i += 1) {
      expect(qr.modules[0]?.[i]).toBe(true);
      expect(qr.modules[6]?.[i]).toBe(true);
      expect(qr.modules[i]?.[0]).toBe(true);
      expect(qr.modules[i]?.[6]).toBe(true);
    }
  });

  it('uses QR field instead of signature image in layout and PDF output', async () => {
    expect(DEFAULT_CERTIFICATE_LAYOUT.some((f) => f.id === 'qrCode' && f.type === 'qr')).toBe(true);
    expect(DEFAULT_CERTIFICATE_LAYOUT.some((f) => f.id === 'verificationCode')).toBe(true);
    expect(DEFAULT_CERTIFICATE_LAYOUT.some((f) => f.type === 'signature')).toBe(false);

    const migrated = sanitizeLayout([
      {
        id: 'signature',
        label: 'Tanda Tangan',
        type: 'signature',
        xPct: 75,
        yPct: 75,
        wPct: 16,
        visible: true,
      },
    ]);
    expect(migrated?.[0]?.id).toBe('qrCode');
    expect(migrated?.[0]?.type).toBe('qr');

    const pdf = await generateCertificatePdf({
      certificateNumber: 'SIMAD/BNA/2026/001',
      internName: 'Mulia Andiki',
      studentNumber: '2208107010001',
      institutionName: 'Universitas Syiah Kuala',
      departmentName: 'Teknologi Informasi',
      startDate: '1 Juli 2026',
      endDate: '31 Agustus 2026',
      verificationToken: 'SIMAD-AB23-CD45',
      verificationUrl: 'https://simad.pln.co.id/verify/SIMAD-AB23-CD45',
      signerName: 'NURLANA',
      signerRole: 'Senior Manager Keuangan, Komunikasi & Umum',
      unitName: 'Unit Induk Distribusi Aceh',
    });

    const pdfStr = pdf.toString('latin1');
    expect(pdfStr.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfStr).toContain('%%EOF');
    expect(pdfStr).not.toContain('/ImSig');
    expect(pdfStr).toContain('Kode Verifikasi: SIMAD-AB23-CD45');
    // Vector QR squares drawn with PDF fill operator
    expect(pdfStr).toContain(' re f\n');
  });

  it('enforces 15-day R2 retention lock (410 Gone) on download while keeping QR verify valid permanently', async () => {
    const expiredDate = new Date(Date.now() - 60_000);
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

    const baseCert = {
      id: 'cert-1',
      certificateNumber: 'SIMAD/BNA/2026/009',
      verificationToken: 'SIMAD-KL78-MN92',
      approvalStatus: 'GENERATED',
      generatedAt: new Date(Date.now() - 16 * 24 * 60 * 60 * 1000),
      fileId: 'file-1',
      fileExpiresAt: expiredDate,
      fileDeletedAt: expiredDate,
      internship: {
        officeLocation: { id: 'office-1', name: 'Kantor Wilayah Aceh', address: 'Banda Aceh' },
        department: { id: 'dept-1', code: 'TI', name: 'Teknologi Informasi' },
        actualStartDate: new Date('2026-07-01T00:00:00.000Z'),
        actualEndDate: new Date('2026-08-31T00:00:00.000Z'),
        evaluation: { grade: 'A', finalScore: 92 },
        internProfile: {
          studentNumber: '2208107010010',
          institution: { id: 'inst-1', name: 'Universitas Syiah Kuala' },
          major: { id: 'maj-1', name: 'Informatika' },
          user: { id: 'intern-1', fullName: 'Budi Santoso', email: 'budi@example.com' },
        },
      },
      file: null,
      template: null,
      generatedBy: null,
      approvedBy: null,
    };

    const settingStub = spyOn(certificateService, 'getSettingForOffice').mockResolvedValue({
      id: 'set-1',
      officeLocationId: 'office-1',
      signerName: 'NURLANA',
      signerRole: 'Senior Manager Keuangan, Komunikasi & Umum',
      stampFileId: null,
      templateFileId: null,
      stampFile: null,
      templateFile: null,
      certificateNumberFormat: 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
      isActive: true,
    } as Awaited<ReturnType<typeof certificateService.getSettingForOffice>>);
    restorers.push(() => settingStub.mockRestore());

    // 1. Deleted / expired file throws 410 Gone
    stubPrismaModel(
      'certificate',
      {
        findUnique: async () => baseCert,
        findFirst: async () => baseCert,
      },
      restorers,
    );

    await expect(
      certificateService.getCertificatePdf('cert-1', {
        id: 'intern-1',
        roles: ['intern'],
      } as Parameters<typeof certificateService.getCertificatePdf>[1]),
    ).rejects.toMatchObject({ status: 410 } satisfies Partial<AppError>);

    // 2. QR verification remains valid permanently even after R2 PDF deletion
    const verified = await certificateService.verify('simad-kl78-mn92');
    expect(verified.valid).toBe(true);
    expect(verified.certificate?.verificationCode).toBe('SIMAD-KL78-MN92');
    expect(verified.certificate?.signerName).toBe('NURLANA');
    expect(verified.certificate?.pdfAvailable).toBe(false);

    // 3. Active certificate streams from FileService
    const activeCert = {
      ...baseCert,
      fileId: 'file-active',
      fileExpiresAt: futureDate,
      fileDeletedAt: null,
    };
    stubPrismaModel(
      'certificate',
      {
        findUnique: async () => activeCert,
        findFirst: async () => ({ ...activeCert, approvalStatus: 'WAITING_APPROVAL' }),
      },
      restorers,
    );

    const streamSpy = spyOn(FileService, 'getFileStream').mockResolvedValue({
      stream: new ReadableStream(),
      contentType: 'application/pdf',
      contentLength: 1024,
      file: {} as never,
    });
    restorers.push(() => streamSpy.mockRestore());

    const downloadRes = await certificateService.getCertificatePdf('cert-1', {
      id: 'intern-1',
      roles: ['intern'],
    } as Parameters<typeof certificateService.getCertificatePdf>[1]);
    expect(downloadRes.certificateNumber).toBe('SIMAD/BNA/2026/009');
    expect(downloadRes.contentType).toBe('application/pdf');

    // 4. Waiting approval is rejected by verify()
    const notIssued = await certificateService.verify('SIMAD-KL78-MN92');
    expect(notIssued.valid).toBe(false);
    expect(notIssued.certificate).toBeNull();
  });

  it('preserves existing personal verification code and extends expiry 15 days on regenerate', async () => {
    const existingCert = {
      id: 'cert-regen',
      internshipId: 'intern-ship-1',
      certificateNumber: 'SIMAD/BNA/2026/050',
      verificationToken: 'SIMAD-KEEP-9988',
      fileId: 'old-file-id',
    };

    const existingInternship = {
      id: 'intern-ship-1',
      status: 'COMPLETED',
      officeLocationId: 'office-1',
      actualStartDate: new Date('2026-07-01T00:00:00.000Z'),
      actualEndDate: new Date('2026-08-31T00:00:00.000Z'),
      evaluation: { id: 'eval-1', status: 'FINAL', grade: 'A', finalScore: 95 },
      certificate: existingCert,
      officeLocation: { id: 'office-1', name: 'Kantor Wilayah Aceh', address: 'Banda Aceh' },
      department: { id: 'dept-1', code: 'TI', name: 'Teknologi Informasi' },
      internProfile: {
        studentNumber: '2208107010015',
        institution: { id: 'inst-1', name: 'Universitas Syiah Kuala' },
        major: { id: 'maj-1', name: 'Informatika' },
        user: { id: 'user-intern-1', fullName: 'Andi Wijaya', email: 'andi@example.com' },
      },
    };

    stubPrismaModel('certificate', { findUnique: async () => existingCert }, restorers);
    stubPrismaModel('internship', { findUnique: async () => existingInternship }, restorers);
    stubPrismaModel('certificateTemplate', { findFirst: async () => null }, restorers);

    const settingSpy = spyOn(certificateService, 'getSettingForOffice').mockResolvedValue({
      id: 'set-1',
      officeLocationId: 'office-1',
      signerName: 'NURLANA',
      signerRole: 'Senior Manager Keuangan, Komunikasi & Umum',
      stampFileId: null,
      templateFileId: null,
      stampFile: null,
      templateFile: null,
      certificateNumberFormat: 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
      isActive: true,
    } as Awaited<ReturnType<typeof certificateService.getSettingForOffice>>);
    restorers.push(() => settingSpy.mockRestore());

    const allocSpy = spyOn(
      certificateService as unknown as {
        allocateCertificateNumber: () => Promise<string>;
      },
      'allocateCertificateNumber',
    ).mockResolvedValue('SIMAD/BNA/2026/050');
    restorers.push(() => allocSpy.mockRestore());

    const pdfSpy = spyOn(
      certificateService as unknown as {
        createPdfFile: () => Promise<{ id: string }>;
      },
      'createPdfFile',
    ).mockResolvedValue({ id: 'new-file-id' });
    restorers.push(() => pdfSpy.mockRestore());

    const cleanupSpy = spyOn(FileService, 'removeIfUnreferenced').mockResolvedValue();
    restorers.push(() => cleanupSpy.mockRestore());

    const notifySpy = spyOn(notificationService, 'send').mockResolvedValue({} as never);
    restorers.push(() => notifySpy.mockRestore());

    let capturedUpsertArgs: Record<string, unknown> | null = null;
    stubPrismaModel(
      '$transaction',
      async (fn: unknown) => {
        const fakeTx = {
          certificate: {
            upsert: async (args: Record<string, unknown>) => {
              capturedUpsertArgs = args;
              const upd = args.update as Record<string, unknown>;
              return {
                ...existingCert,
                fileId: upd.fileId,
                generatedById: upd.generatedById,
                generatedAt: upd.generatedAt,
                verificationToken: upd.verificationToken,
                fileExpiresAt: upd.fileExpiresAt,
                fileDeletedAt: upd.fileDeletedAt,
                expiryReminderSentAt: upd.expiryReminderSentAt,
                approvalStatus: upd.approvalStatus,
                createdAt: new Date(),
                file: { id: 'new-file-id', url: 'https://r2.test/sertifikat/new.pdf' },
                generatedBy: { id: 'hr-1', fullName: 'HR Admin' },
                internship: existingInternship,
              };
            },
          },
        };
        return (fn as (tx: typeof fakeTx) => Promise<unknown>)(fakeTx);
      },
      restorers,
    );

    const res = await certificateService.regenerate('cert-regen', 'hr-1');

    expect(res.verificationToken).toBe('SIMAD-KEEP-9988');
    expect(res.hasActiveFile).toBe(true);
    expect(res.fileDeletedAt).toBeNull();
    expect(capturedUpsertArgs).not.toBeNull();
    expect(cleanupSpy).toHaveBeenCalledWith('old-file-id');

    const expiresMs = new Date(res.fileExpiresAt!).getTime() - Date.now();
    // Roughly 15 days (14.9..15.1 days)
    expect(expiresMs).toBeGreaterThan(14.5 * 24 * 60 * 60 * 1000);
    expect(expiresMs).toBeLessThan(15.2 * 24 * 60 * 60 * 1000);
  });

  it('sends H-3 reminder once and deletes R2 object before DB cleanup when expired', async () => {
    const now = new Date('2026-12-20T03:30:00.000Z');
    const inTwoDays = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    const expiringCert = {
      id: 'cert-expiring',
      certificateNumber: 'SIMAD/BNA/2026/100',
      verificationToken: 'SIMAD-REM1-2345',
      fileId: 'file-rem',
      fileExpiresAt: inTwoDays,
      expiryReminderSentAt: null,
      internship: {
        internProfile: {
          user: { id: 'user-rem', fullName: 'Siti Aisyah', email: 'siti@example.com' },
        },
      },
    };

    const expiredCert = {
      id: 'cert-expired',
      certificateNumber: 'SIMAD/BNA/2026/101',
      verificationToken: 'SIMAD-DEL1-6789',
      fileId: 'file-del',
      fileExpiresAt: twoHoursAgo,
      fileDeletedAt: null,
      file: {
        id: 'file-del',
        url: 'https://pub-123.r2.dev/sertifikat/cert-101.pdf',
        storageProvider: 'r2',
      },
      internship: {
        internProfile: {
          user: { id: 'user-del', fullName: 'Rahmat', email: 'rahmat@example.com' },
        },
      },
    };

    let findManyCall = 0;
    const reminderUpdates: Array<string> = [];
    const dbDeletedCerts: Array<string> = [];

    stubPrismaModel(
      'certificate',
      {
        findMany: async () => {
          findManyCall += 1;
          return findManyCall === 1 ? [expiringCert] : [expiredCert];
        },
        update: async (args: { where: { id: string } }) => {
          reminderUpdates.push(args.where.id);
          return {};
        },
      },
      restorers,
    );

    const notifySpy = spyOn(notificationService, 'send').mockResolvedValue({} as never);
    const emailSpy = spyOn(emailServiceModule.emailService, 'sendEmail').mockResolvedValue();
    const deletedR2Keys: string[] = [];
    let shouldFailR2 = false;
    const s3Spy = spyOn(S3Client.prototype, 'send').mockImplementation((async (cmd: unknown) => {
      if (shouldFailR2) {
        throw new Error('R2 down');
      }
      if (cmd instanceof DeleteObjectCommand) {
        deletedR2Keys.push(String(cmd.input.Key ?? ''));
      }
      return {};
    }) as never);
    restorers.push(
      () => notifySpy.mockRestore(),
      () => emailSpy.mockRestore(),
      () => s3Spy.mockRestore(),
    );

    stubPrismaModel(
      '$transaction',
      async (fn: unknown) => {
        const fakeTx = {
          certificate: {
            update: async (args: { where: { id: string } }) => {
              dbDeletedCerts.push(args.where.id);
              return {};
            },
          },
          file: {
            update: async () => ({}),
          },
        };
        return (fn as (tx: typeof fakeTx) => Promise<unknown>)(fakeTx);
      },
      restorers,
    );

    const result = await certificateService.runCertificateR2RetentionJob(now);

    expect(result).toEqual({ remindedCount: 1, deletedCount: 1, failedCount: 0 });
    expect(reminderUpdates).toEqual(['cert-expiring']);
    expect(emailSpy).toHaveBeenCalledTimes(1);
    expect(deletedR2Keys).toEqual(['sertifikat/cert-101.pdf']);
    expect(dbDeletedCerts).toEqual(['cert-expired']);

    // Failure case: if R2 delete fails, DB must NOT be marked deleted
    findManyCall = 0;
    dbDeletedCerts.length = 0;
    shouldFailR2 = true;

    // Simulate 0 expiring certs & 1 expired cert
    let secondCall = 0;
    stubPrismaModel(
      'certificate',
      {
        findMany: async () => {
          secondCall += 1;
          return secondCall === 1 ? [] : [expiredCert];
        },
        update: async () => ({}),
      },
      restorers,
    );

    const failResult = await certificateService.runCertificateR2RetentionJob(now);
    expect(failResult).toEqual({ remindedCount: 0, deletedCount: 0, failedCount: 1 });
    expect(dbDeletedCerts).toEqual([]);
  });

  it('wires public verify, cron retention routes, and overlap-safe cron execution', async () => {
    const verifySpy = spyOn(certificateService, 'verify').mockResolvedValue({
      valid: true,
      message: 'Sertifikat sah',
      certificate: {
        certificateNumber: 'SIMAD/BNA/2026/001',
        verificationCode: 'SIMAD-HTTP-TEST',
        recipientName: 'Sari Dewi',
        studentNumber: '2208107010099',
        institutionName: 'USK',
        majorName: 'Informatika',
        department: 'IT',
        officeLocation: 'Kantor Wilayah Aceh',
        unitName: 'Unit Induk Distribusi Aceh',
        signerName: 'NURLANA',
        signerRole: 'Senior Manager',
        period: { startDate: new Date('2026-07-01'), endDate: new Date('2026-08-31') },
        evaluation: { grade: 'A', finalScore: 91 },
        issuedAt: new Date('2026-09-01'),
        pdfAvailable: false,
        fileExpiresAt: new Date('2026-09-16'),
        fileDeletedAt: new Date('2026-09-17'),
      },
    } as never);
    const previewSpy = spyOn(certificateService, 'previewCertificateR2Retention').mockResolvedValue(
      {
        retentionDays: 15,
        reminderWindowDays: 3,
        expiringSoonCount: 2,
        expiredCount: 1,
        checkedAt: new Date().toISOString(),
      },
    );
    const runSpy = spyOn(certificateService, 'runCertificateR2RetentionJob').mockResolvedValue({
      remindedCount: 2,
      deletedCount: 1,
      failedCount: 0,
    });
    const prevCronSecret = process.env.CRON_SECRET;
    const prevInternalSecret = process.env.INTERNAL_API_SECRET;
    process.env.CRON_SECRET = 'test-cron-secret-value';
    const internalSecret = prevInternalSecret || 'test-internal-api-key';
    process.env.INTERNAL_API_SECRET = internalSecret;
    restorers.push(
      () => verifySpy.mockRestore(),
      () => previewSpy.mockRestore(),
      () => runSpy.mockRestore(),
      () => {
        if (prevCronSecret === undefined) Reflect.deleteProperty(process.env, 'CRON_SECRET');
        else process.env.CRON_SECRET = prevCronSecret;
        if (prevInternalSecret === undefined) {
          Reflect.deleteProperty(process.env, 'INTERNAL_API_SECRET');
        } else {
          process.env.INTERNAL_API_SECRET = prevInternalSecret;
        }
      },
    );

    const verifyRes = await app.handle(
      new Request('http://localhost/api/v1/certificates/verify/SIMAD-HTTP-TEST', {
        headers: { 'x-internal-api-key': internalSecret },
      }),
    );
    expect(verifyRes.status).toBe(200);
    const verifyJson = (await verifyRes.json()) as { data?: { valid?: boolean } };
    expect(verifyJson.data?.valid).toBe(true);

    const previewRes = await app.handle(
      new Request('http://localhost/api/v1/cron/cleanup/certificates/preview', {
        headers: {
          Authorization: 'Bearer test-cron-secret-value',
          'x-internal-api-key': internalSecret,
        },
      }),
    );
    expect(previewRes.status).toBe(200);
    const previewJson = (await previewRes.json()) as { data?: { expiredCount?: number } };
    expect(previewJson.data?.expiredCount).toBe(1);

    const runRes = await app.handle(
      new Request('http://localhost/api/v1/cron/cleanup/certificates', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-cron-secret-value',
          'x-internal-api-key': internalSecret,
        },
      }),
    );
    expect(runRes.status).toBe(200);
    const runJson = (await runRes.json()) as { data?: { deletedCount?: number } };
    expect(runJson.data?.deletedCount).toBe(1);

    await executeCertificateRetentionCron();
    expect(runSpy).toHaveBeenCalledTimes(2);
  });

  it('retains existing templateFileId when omitted in upsertOfficeSetting and clears + cleans up only on explicit null', async () => {
    const existingRow = {
      id: 'cs-office-1',
      officeLocationId: '11111111-1111-4111-8111-111111111111',
      signerName: 'NURLANA',
      signerRole: 'Senior Manager',
      stampFileId: null,
      templateFileId: 'file-tpl-keep',
      templateUrl: null,
      layout: null,
      certificateNumberFormat: 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
      isActive: true,
    };

    const capturedUpdates: Array<Record<string, unknown>> = [];
    stubPrismaModel(
      'officeLocation',
      {
        findUnique: async () => ({ id: existingRow.officeLocationId, name: 'PLN Banda Aceh' }),
      },
      restorers,
    );
    const certSettingDelegate = {
      findFirst: async () => existingRow,
      findUnique: async () => existingRow,
      upsert: async (args: { update: Record<string, unknown> }) => {
        capturedUpdates.push(args.update);
        return {
          ...existingRow,
          ...args.update,
          officeLocation: {
            id: existingRow.officeLocationId,
            name: 'PLN Banda Aceh',
            address: null,
          },
          stampFile: null,
          templateFile:
            args.update.templateFileId === null
              ? null
              : {
                  id: 'file-tpl-keep',
                  url: 'https://r2.test/certificate-templates/a.webp',
                  originalName: 'a.webp',
                },
        };
      },
    };
    stubPrismaModel('certificateSetting', certSettingDelegate, restorers);
    stubPrismaModel(
      '$transaction',
      async (fn: unknown) =>
        (fn as (tx: { certificateSetting: typeof certSettingDelegate }) => Promise<unknown>)({
          certificateSetting: certSettingDelegate,
        }),
      restorers,
    );

    const cleanupSpy = spyOn(FileService, 'removeIfUnreferenced').mockResolvedValue();
    restorers.push(() => cleanupSpy.mockRestore());

    // 1. Omitting templateFileId must NOT wipe it
    await certificateService.upsertOfficeSetting({
      officeLocationId: existingRow.officeLocationId,
      signerName: 'Pejabat Baru',
      signerRole: 'Manager SDM',
    });
    expect(capturedUpdates[0]).toBeDefined();
    expect('templateFileId' in capturedUpdates[0]!).toBe(false);
    expect(cleanupSpy).not.toHaveBeenCalled();

    // 2. Explicit templateFileId: null clears DB column and cleans up orphan R2 file
    await certificateService.upsertOfficeSetting({
      officeLocationId: existingRow.officeLocationId,
      signerName: 'Pejabat Baru',
      signerRole: 'Manager SDM',
      templateFileId: null,
    });
    expect(capturedUpdates[1]?.templateFileId).toBeNull();
    expect(cleanupSpy).toHaveBeenCalledWith('file-tpl-keep');
  });

  it('allocates certificate numbers with {MONTH} and non-trailing {NUM} placeholders', async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');

    stubPrismaModel(
      '$transaction',
      async (fn: unknown) => {
        const fakeTx = {
          $executeRaw: async () => 1,
          officeLocation: {
            findUnique: async () => ({ id: 'office-1', name: 'Aceh Besar' }),
          },
          certificateSetting: {
            findUnique: async () => ({
              isActive: true,
              certificateNumberFormat: 'SIMAD/{NUM}/{MONTH}/{YEAR}',
            }),
            findFirst: async () => null,
          },
          certificate: {
            findUnique: async () => null,
            findMany: async () => [
              { certificateNumber: `SIMAD/0003/${month}/${year}` },
              { certificateNumber: `SIMAD/0007/${month}/${year}` },
            ],
            upsert: async () => ({}),
          },
        };
        return (fn as (tx: typeof fakeTx) => Promise<unknown>)(fakeTx);
      },
      restorers,
    );

    const alloc = (
      certificateService as unknown as {
        allocateCertificateNumber: (
          internshipId: string,
          officeLocationId?: string | null,
          evaluationId?: string,
        ) => Promise<string>;
      }
    ).allocateCertificateNumber.bind(certificateService);

    const next = await alloc('internship-1', 'office-1', 'eval-1');
    expect(next).toBe(`SIMAD/0008/${month}/${year}`);
  });

  it('respects visible:false, interpolates placeholders, normalizes typography, and blocks untrusted HTTP template URLs in PDF', async () => {
    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async () => {
      throw new Error('fetch should NOT be called for untrusted templateUrl');
    }) as unknown as typeof fetch);
    restorers.push(() => fetchSpy.mockRestore());

    const customLayout = DEFAULT_CERTIFICATE_LAYOUT.map((f) =>
      f.id === 'grade'
        ? { ...f, visible: false }
        : f.id === 'certificateNumber'
          ? { ...f, visible: true, text: 'No. {certificateNumber} – Resmi' }
          : f,
    );

    const pdf = await generateCertificatePdf({
      certificateNumber: 'SIMAD/ACEH/2026/0042',
      internName: 'Teuku “Fajar” – Putra',
      studentNumber: '2208107010077',
      institutionName: 'Universitas Syiah Kuala',
      departmentName: 'Teknologi Informasi',
      startDate: '1 Juli 2026',
      endDate: '31 Agustus 2026',
      gradeLabel: 'SANGAT KOMPETEN',
      verificationToken: 'SIMAD-XY99-PQ12',
      verificationUrl: 'https://simad.pln.co.id/verify/SIMAD-XY99-PQ12',
      signerName: 'NURLANA',
      signerRole: 'Senior Manager Keuangan, Komunikasi & Umum',
      unitName: 'PLN UP3 Lhokseumawe',
      templateUrl: 'https://evil.internal.example/ssrf.png',
      layout: customLayout,
    });

    const pdfStr = pdf.toString('latin1');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(pdfStr).toContain('No. SIMAD/ACEH/2026/0042 - Resmi');
    expect(pdfStr).toContain('TEUKU "FAJAR" - PUTRA');
    expect(pdfStr).toContain('PLN UP3 Lhokseumawe');
    // Hidden field (grade) must not be drawn
    expect(pdfStr).not.toContain('SANGAT KOMPETEN');
  });

  it('rejects PDF uploads for certificate-templates and id-card-templates folders', async () => {
    const fakePdfBuffer = Buffer.from('%PDF-1.4');

    await expect(
      FileService.upload('hr-1', {
        buffer: fakePdfBuffer,
        originalName: 'template.pdf',
        mimeType: 'application/pdf',
        size: fakePdfBuffer.length,
        folder: 'certificate-templates',
      }),
    ).rejects.toMatchObject({ status: 422 } satisfies Partial<AppError>);

    await expect(
      FileService.upload('hr-1', {
        buffer: fakePdfBuffer,
        originalName: 'template.pdf',
        mimeType: 'application/pdf',
        size: fakePdfBuffer.length,
        folder: 'id-card-templates',
      }),
    ).rejects.toMatchObject({ status: 422 } satisfies Partial<AppError>);
  });
});
