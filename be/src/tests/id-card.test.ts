import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import prisma from '@/../prisma/client';
import app from '@/app';
import {
  DEFAULT_ID_CARD_BACK_LAYOUT,
  DEFAULT_ID_CARD_FRONT_LAYOUT,
  ID_CARD_PAGE,
  sanitizeIdCardLayout,
} from '@/config/id-card.layout';
import { IdCardDownloadQuery } from '@/dtos/id-card.dto';
import FileService from '@/services/file.service';
import idCardService, { ELIGIBLE_ID_CARD_STATUSES } from '@/services/id-card.service';
import { generateIdCardPdf } from '@/utils/id-card-pdf.util';
import { isAllowedR2Key } from '@/utils/r2-utils';
import { Prisma } from '@prisma/client';
import { Value } from '@sinclair/typebox/value';
import sharp from 'sharp';

async function createSamplePhotoPng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 240,
      height: 300,
      channels: 3,
      background: { r: 22, g: 120, b: 196 },
    },
  })
    .png()
    .toBuffer();
}

async function createSampleTransparentLogoPng(): Promise<Buffer> {
  const svg = `<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg">
    <circle cx="80" cy="80" r="64" fill="#fdb913" />
    <circle cx="80" cy="80" r="32" fill="#0b2d4d" />
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

describe('ID Card Layout & Eligibility Rules', () => {
  it('sanitizes layout fields, clamps out-of-range coordinates, and preserves photo/logo attributes', () => {
    const result = sanitizeIdCardLayout([
      {
        id: 'photo',
        label: 'Foto Peserta',
        type: 'photo',
        xPct: 140,
        yPct: -10,
        scale: 10,
        widthPct: 38,
        heightPct: 25.5,
        shape: 'circle',
        borderColor: '#0077b6',
        borderWidth: 2,
      },
      {
        id: 'fullName',
        label: 'Nama Peserta',
        type: 'system',
        xPct: 50,
        yPct: 72,
        scale: 1.1,
        color: 'invalid-color',
        bold: true,
        uppercase: true,
      },
      {
        id: 'photo', // duplikat harus diabaikan
        label: 'Duplikat',
        type: 'photo',
        xPct: 10,
        yPct: 10,
        scale: 1,
      },
    ]);

    expect(result).not.toBeNull();
    expect(result?.length).toBe(2);
    expect(result?.[0]?.xPct).toBe(100);
    expect(result?.[0]?.yPct).toBe(0);
    expect(result?.[0]?.scale).toBe(4);
    expect(result?.[0]?.shape).toBe('circle');
    expect(result?.[1]?.color).toBe('#0b2d4d');
  });

  it('allows empty array only when allowEmpty=true (for clean back layout)', () => {
    expect(sanitizeIdCardLayout([])).toBeNull();
    expect(sanitizeIdCardLayout([], { allowEmpty: true })).toEqual([]);
  });

  it('recognizes id-card-templates/ as an allowed R2 folder key', () => {
    expect(isAllowedR2Key('id-card-templates/front-pln.webp')).toBe(true);
    expect(isAllowedR2Key('https://pub-xxx.r2.dev/id-card-templates/back.webp')).toBe(true);
    expect(isAllowedR2Key('id-card-templates/../secret.env')).toBe(false);
  });

  it('grants ID Card eligibility from PENDING through COMPLETED/CERTIFICATE_GENERATED and excludes ARCHIVED', () => {
    expect(ELIGIBLE_ID_CARD_STATUSES.has('PENDING')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('ACTIVE')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('COMPLETED')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('CERTIFICATE_GENERATED')).toBe(true);
    expect(ELIGIBLE_ID_CARD_STATUSES.has('ARCHIVED')).toBe(false);
  });

  it('accepts inline and attachment disposition options on IdCardDownloadQuery DTO', () => {
    expect(Value.Check(IdCardDownloadQuery, { layout: 'card', disposition: 'inline' })).toBe(true);
    expect(Value.Check(IdCardDownloadQuery, { layout: 'a4', disposition: 'attachment' })).toBe(
      true,
    );
    expect(Value.Check(IdCardDownloadQuery, { layout: 'card', disposition: 'invalid' })).toBe(
      false,
    );
  });
});

describe('ID Card PDF Generator (55x85 mm 2-page & A4 print sheet)', () => {
  it('generates valid 2-page CR80 PDF embedding default front/back assets, rounded photo SMask, transparent logo SMask, name, and NPM', async () => {
    const [photoBuffer, logoBuffer] = await Promise.all([
      createSamplePhotoPng(),
      createSampleTransparentLogoPng(),
    ]);

    const pdfBuffer = await generateIdCardPdf({
      fullName: 'Mulia Andiki Pratama',
      studentNumber: '2208107010042',
      institutionName: 'Universitas Syiah Kuala',
      departmentName: 'Teknologi Informasi',
      officeName: 'PLN UID Aceh',
      periodText: '1 Jul 2026 - 30 Sep 2026',
      frontLayout: DEFAULT_ID_CARD_FRONT_LAYOUT,
      backLayout: DEFAULT_ID_CARD_BACK_LAYOUT,
      photoBuffer,
      institutionLogoBuffer: logoBuffer,
      printMode: 'card',
    });

    const pdfLatin1 = pdfBuffer.toString('latin1');
    expect(pdfLatin1.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfLatin1).toContain('/Count 2');
    expect(pdfLatin1).toContain(`/MediaBox [0 0 ${ID_CARD_PAGE.width} ${ID_CARD_PAGE.height}]`);
    expect(pdfLatin1).toContain('/ImBgF');
    expect(pdfLatin1).toContain('/ImBgB');
    expect(pdfLatin1).toContain('/SMask');
    expect(pdfLatin1).toContain('MULIA ANDIKI PRATAMA');
    expect(pdfLatin1).toContain('NPM: 2208107010042');
    expect(pdfLatin1.trimEnd().endsWith('%%EOF')).toBe(true);
  });

  it('generates valid 1-page A4 print sheet with both front and back sides and crop marks', async () => {
    const [photoBuffer, logoBuffer] = await Promise.all([
      createSamplePhotoPng(),
      createSampleTransparentLogoPng(),
    ]);

    const pdfBuffer = await generateIdCardPdf({
      fullName: 'Alya Israj Fatin',
      studentNumber: '230401039',
      institutionName: 'Universitas Syiah Kuala',
      departmentName: 'Keuangan, Komunikasi & Umum',
      officeName: 'PLN UID Aceh',
      periodText: '1 Jul 2026 - 31 Agu 2026',
      frontLayout: DEFAULT_ID_CARD_FRONT_LAYOUT,
      backLayout: DEFAULT_ID_CARD_BACK_LAYOUT.map((f) => ({ ...f, visible: true })),
      photoBuffer,
      institutionLogoBuffer: logoBuffer,
      printMode: 'a4',
    });

    const pdfLatin1 = pdfBuffer.toString('latin1');
    expect(pdfLatin1.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfLatin1).toContain('/Count 1');
    expect(pdfLatin1).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(pdfLatin1).toContain('(SISI DEPAN)');
    expect(pdfLatin1).toContain('(SISI BELAKANG)');
    expect(pdfLatin1).toContain('ALYA ISRAJ FATIN');
    expect(pdfLatin1).toContain('NPM: 230401039');
  });

  it('skips blank custom text labels, normalizes curly quotes/dashes, wraps unbroken long words, and renders initials placeholder when photo is missing', async () => {
    const customFront = [
      ...DEFAULT_ID_CARD_FRONT_LAYOUT,
      {
        id: 'custom_blank',
        label: 'SHOULD_NOT_PRINT_LABEL',
        type: 'custom' as const,
        xPct: 50,
        yPct: 60,
        scale: 1,
        visible: true,
        text: '   ',
        color: '#0b2d4d',
        align: 'left' as const,
      },
      {
        id: 'custom_note',
        label: 'Catatan',
        type: 'custom' as const,
        xPct: 50,
        yPct: 64,
        scale: 1,
        visible: true,
        text: 'Unit “Aceh” – SUPERLONGTOKENWITHOUTSPACES1234567890ABCDEF',
        color: '#0b2d4d',
        align: 'right' as const,
      },
    ];

    const pdfBuffer = await generateIdCardPdf({
      fullName: 'Teuku Fajar',
      studentNumber: '2208107010099',
      institutionName: 'Universitas Syiah Kuala',
      departmentName: 'TI',
      officeName: 'PLN UID Aceh',
      periodText: '1 Jul 2026 - 30 Sep 2026',
      frontLayout: customFront,
      backLayout: DEFAULT_ID_CARD_BACK_LAYOUT,
      printMode: 'card',
    });

    const pdfLatin1 = pdfBuffer.toString('latin1');
    expect(pdfLatin1).not.toContain('SHOULD_NOT_PRINT_LABEL');
    expect(pdfLatin1).toContain('Unit "Aceh" -');
    // Fallback photo initials ("TF") drawn inside shaped frame
    expect(pdfLatin1).toContain('(TF)');
  });
});

describe('ID Card Service Inheritance, R2 Orphan Safety & CORS Exposure', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  it('stores Prisma.DbNull for frontLayout/backLayout when creating an office template override without layout payload', async () => {
    const prismaRecord = prisma as unknown as Record<string, unknown>;
    const originalIdCardSetting = prismaRecord.idCardSetting;
    const originalOfficeLocation = prismaRecord.officeLocation;
    const originalFile = prismaRecord.file;
    const originalTransaction = prismaRecord.$transaction;
    const originalAuditLog = prismaRecord.auditLog;
    const capturedCreateCalls: Array<Record<string, unknown>> = [];

    prismaRecord.officeLocation = {
      findUnique: async () => ({ id: '22222222-2222-4222-8222-222222222222' }),
    };
    prismaRecord.file = {
      findUnique: async () => ({ id: '33333333-3333-4333-8333-333333333333', deletedAt: null }),
    };
    const idCardSettingDelegate = {
      findFirst: async () => null,
      findUnique: async () => null,
      create: async (args: { data: Record<string, unknown> }) => {
        capturedCreateCalls.push(args.data);
        return {
          id: 'idc-1',
          officeLocationId: args.data.officeLocationId,
          officeLocation: {
            id: '22222222-2222-4222-8222-222222222222',
            name: 'PLN UP3 Meulaboh',
            address: null,
          },
          frontTemplateFileId: args.data.frontTemplateFileId,
          backTemplateFileId: null,
          frontTemplateFile: {
            id: '33333333-3333-4333-8333-333333333333',
            url: 'https://r2.test/id-card-templates/front.webp',
            originalName: 'front.webp',
          },
          backTemplateFile: null,
          frontLayout: null,
          backLayout: null,
          isActive: true,
          updatedAt: new Date(),
        };
      },
    };
    prismaRecord.idCardSetting = idCardSettingDelegate;
    prismaRecord.auditLog = {
      create: async () => ({}),
    };
    prismaRecord.$transaction = async (fn: unknown) =>
      (
        fn as (tx: {
          idCardSetting: typeof idCardSettingDelegate;
          auditLog: { create: () => Promise<Record<string, never>> };
        }) => Promise<unknown>
      )({
        idCardSetting: idCardSettingDelegate,
        auditLog: { create: async () => ({}) },
      });
    restorers.push(() => {
      prismaRecord.idCardSetting = originalIdCardSetting;
      prismaRecord.officeLocation = originalOfficeLocation;
      prismaRecord.file = originalFile;
      prismaRecord.$transaction = originalTransaction;
      prismaRecord.auditLog = originalAuditLog;
    });

    const saved = await idCardService.upsertSetting('hr-1', {
      officeLocationId: '22222222-2222-4222-8222-222222222222',
      frontTemplateFileId: '33333333-3333-4333-8333-333333333333',
    });

    expect(capturedCreateCalls[0]?.frontLayout).toBe(Prisma.DbNull);
    expect(capturedCreateCalls[0]?.backLayout).toBe(Prisma.DbNull);
    expect(saved.isLayoutInherited).toBe(true);
    expect(saved.isFrontTemplateInherited).toBe(false);
  });

  it('protects files referenced by idCardFrontTemplates or idCardBackTemplates from orphan deletion', async () => {
    const prismaRecord = prisma as unknown as Record<string, unknown>;
    const originalFile = prismaRecord.file;
    let softDeleted = false;

    prismaRecord.file = {
      findUnique: async () => ({
        id: 'file-in-use',
        url: 'https://r2.test/id-card-templates/front.webp',
        deletedAt: null,
        _count: {
          applicationDocuments: 0,
          attendanceSelfies: 0,
          certificates: 0,
          certificateTemplates: 0,
          certificateStamps: 0,
          certificateSettings: 0,
          idCardFrontTemplates: 1,
          idCardBackTemplates: 0,
          correctionEvidence: 0,
          userAvatars: 0,
          userDocuments: 0,
        },
      }),
      update: async () => {
        softDeleted = true;
        return {};
      },
    };
    restorers.push(() => {
      prismaRecord.file = originalFile;
    });

    await FileService.removeIfUnreferenced('file-in-use');
    expect(softDeleted).toBe(false);
  });

  it('exposes Content-Disposition header in CORS responses', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/health', {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://localhost:3000',
          'Access-Control-Request-Method': 'GET',
        },
      }),
    );
    const exposed = res.headers.get('access-control-expose-headers') ?? '';
    expect(exposed.toLowerCase()).toContain('content-disposition');
  });
});

describe('ID Card Waiting-Phase Access (getMyIdCard & downloadMyIdCard)', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  function mockWaitingPrisma(options: {
    hasPhoto: boolean;
    institutionLogo?: string | null;
    studentNumber?: string;
    applicationStatus?: string;
    withPendingInternship: boolean;
  }) {
    const prismaRecord = prisma as unknown as Record<string, unknown>;
    const originalUser = prismaRecord.user;
    const originalIdCardSetting = prismaRecord.idCardSetting;
    const originalAuditLog = prismaRecord.auditLog;
    const institutionLogo = options.institutionLogo ?? null;

    prismaRecord.user = {
      findUnique: async () => ({
        id: 'user-wait-1',
        fullName: 'Siti Rahmawati',
        email: 'siti@example.com',
        avatarFile: options.hasPhoto ? { id: 'avatar-1', url: 'https://img.test/photo.png' } : null,
        internProfile: {
          id: 'prof-1',
          studentNumber: options.studentNumber ?? '2208107010011',
          institution: {
            id: 'inst-1',
            name: 'Universitas Syiah Kuala',
            shortName: 'USK',
            logo: institutionLogo,
          },
          major: { id: 'maj-1', name: 'Informatika' },
          applications: options.applicationStatus
            ? [
                {
                  id: 'app-1',
                  status: options.applicationStatus,
                  officeLocationId: 'office-1',
                  requestedStartDate: new Date('2027-01-10T00:00:00.000Z'),
                  requestedEndDate: new Date('2027-03-10T00:00:00.000Z'),
                  officeLocation: { id: 'office-1', name: 'PLN UID Aceh' },
                },
              ]
            : [],
          internships: options.withPendingInternship
            ? [
                {
                  id: 'intern-pending-1',
                  status: 'PENDING',
                  officeLocationId: 'office-1',
                  actualStartDate: new Date('2027-01-10T00:00:00.000Z'),
                  actualEndDate: new Date('2027-03-10T00:00:00.000Z'),
                  department: { id: 'dept-1', name: 'Teknologi Informasi' },
                  officeLocation: { id: 'office-1', name: 'PLN UID Aceh' },
                  internProfile: {
                    id: 'prof-1',
                    studentNumber: options.studentNumber ?? '2208107010011',
                    institution: {
                      id: 'inst-1',
                      name: 'Universitas Syiah Kuala',
                      shortName: 'USK',
                      logo: institutionLogo,
                    },
                    major: { id: 'maj-1', name: 'Informatika' },
                    user: {
                      id: 'user-wait-1',
                      fullName: 'Siti Rahmawati',
                      email: 'siti@example.com',
                      avatarFile: options.hasPhoto
                        ? { id: 'avatar-1', url: 'https://img.test/photo.png' }
                        : null,
                    },
                  },
                },
              ]
            : [],
        },
      }),
    };

    prismaRecord.idCardSetting = {
      findUnique: async () => null,
      findFirst: async () => null,
    };

    prismaRecord.auditLog = {
      create: async () => ({}),
    };

    restorers.push(() => {
      prismaRecord.user = originalUser;
      prismaRecord.idCardSetting = originalIdCardSetting;
      prismaRecord.auditLog = originalAuditLog;
    });
  }

  it('allows full preview and PDF download when internship status is PENDING (waiting for start date)', async () => {
    const [samplePhoto, sampleLogo] = await Promise.all([
      createSamplePhotoPng(),
      createSampleTransparentLogoPng(),
    ]);
    mockWaitingPrisma({
      hasPhoto: true,
      institutionLogo: 'https://img.test/logo.png',
      applicationStatus: 'APPROVED',
      withPendingInternship: true,
    });

    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (
      input: string | URL | Request,
    ) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const buf = url.includes('logo') ? sampleLogo : samplePhoto;
      return new Response(new Uint8Array(buf), {
        status: 200,
        headers: { 'Content-Type': 'image/png' },
      });
    }) as typeof fetch);
    restorers.push(() => fetchSpy.mockRestore());

    const info = await idCardService.getMyIdCard('user-wait-1');
    expect(info.eligible).toBe(true);
    expect(info.canDownload).toBe(true);
    expect(info.internshipStatus).toBe('PENDING');
    expect(info.missingFields).toEqual([]);

    const pdfResult = await idCardService.downloadMyIdCard('user-wait-1', 'card', 'attachment');
    expect(pdfResult.contentType).toBe('application/pdf');
    expect(pdfResult.fileName).toContain('2208107010011');
    expect(pdfResult.buffer.toString('latin1').startsWith('%PDF-1.4')).toBe(true);
  });

  it('marks PENDING intern as eligible but blocks PDF download until profile photo is uploaded', async () => {
    mockWaitingPrisma({
      hasPhoto: false,
      institutionLogo: 'https://img.test/logo.png',
      applicationStatus: 'APPROVED',
      withPendingInternship: true,
    });

    const info = await idCardService.getMyIdCard('user-wait-1');
    expect(info.eligible).toBe(true);
    expect(info.canDownload).toBe(false);
    expect(info.hasPhoto).toBe(false);
    expect(info.missingFields).toEqual(['photo']);
    expect(info.reason).toContain('Unggah foto profil');
  });

  it('keeps pre-approval RESUBMITTED applicants in preview mode with accurate HR review message', async () => {
    mockWaitingPrisma({
      hasPhoto: true,
      applicationStatus: 'RESUBMITTED',
      withPendingInternship: false,
    });

    const info = await idCardService.getMyIdCard('user-wait-1');
    expect(info.eligible).toBe(false);
    expect(info.canDownload).toBe(false);
    expect(info.applicationStatus).toBe('RESUBMITTED');
    expect(info.reason).toContain('sedang ditinjau oleh HR Admin');

    await expect(idCardService.downloadMyIdCard('user-wait-1', 'card')).rejects.toThrow(
      'sedang ditinjau oleh HR Admin',
    );
  });
});
