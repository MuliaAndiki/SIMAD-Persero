import fs from 'node:fs';
import path from 'node:path';
import {
  type CertificateLayoutField,
  DEFAULT_CERTIFICATE_LAYOUT,
  sanitizeLayout,
} from '@/config/certificate.layout';
import { AppError, BadRequestError, NotFoundError } from '@/http/error';
import {
  buildFrontendUrl,
  emailService,
  formatDateId,
  sendCertificateStatusEmail,
} from '@/services/email.service';
import evaluationService from '@/services/evaluation.service';
import FileService from '@/services/file.service';
import notificationService from '@/services/notification.service';
import type { AuthUser } from '@/types/auth.types';
import {
  CertificateApprovalStatus,
  type CertificateDetailResponse,
  type CertificateQuery,
  type CertificateResponse,
  type GenerateCertificateBody,
  type UpdateCertificateSettingsBody,
  type UpsertCertificateSettingBody,
} from '@/types/certificate.types';
import { InternshipStatus } from '@/types/internship.types';
import { createAuditLog } from '@/utils/audit.util';
import { generateEmailHtml } from '@/utils/email-template.util';
import { getLogger } from '@/utils/logger';
import { generateCertificatePdf } from '@/utils/pdf.util';
import { generatePersonalVerificationCode } from '@/utils/qr.util';
import { deleteFromR2, isAllowedR2Key } from '@/utils/r2-utils';
import { Prisma } from '@prisma/client';
import prisma from '../../prisma/client';

export const CERTIFICATE_RETENTION_DAYS = 15;
const CERTIFICATE_REMINDER_WINDOW_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_CERT_FORMAT = 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}';
const DEFAULT_SIGNER_NAME = 'NURLANA';
const DEFAULT_SIGNER_ROLE = 'Senior Manager Keuangan, Komunikasi & Umum';

const CERTIFICATE_SETTING_INCLUDE = {
  officeLocation: { select: { id: true, name: true, address: true } },
  stampFile: { select: { id: true, url: true, originalName: true } },
  templateFile: { select: { id: true, url: true, originalName: true } },
} as const;

export interface CertificateSettings {
  id?: string | null;
  signerName: string;
  signerRole: string;
  templateFileId?: string | null;
  templateUrl?: string;
  templateFile?: { id: string; url: string | null; originalName: string | null } | null;
  certificateNumberFormat?: string;
  layout?: CertificateLayoutField[];
}

export interface EffectiveCertificateSetting {
  id: string | null;
  officeLocationId: string | null;
  officeLocation?: { id: string; name: string | null; address: string | null } | null;
  signerName: string;
  signerRole: string;
  stampFileId: string | null;
  stampFile?: { id: string; url: string | null; originalName: string | null } | null;
  templateFileId: string | null;
  templateFile?: { id?: string; url: string | null; originalName?: string | null } | null;
  templateUrl?: string | null;
  isTemplateInherited?: boolean;
  layout: CertificateLayoutField[];
  isLayoutInherited?: boolean;
  certificateNumberFormat: string;
  isActive: boolean;
}

const SETTINGS_FILE_PATH = path.resolve(__dirname, '../config/certificate-settings.json');

/**
 * Service layer modul Certificate.
 * Mendukung multi-kantor certificate settings dan approval flow multi-gate (v1.0.1).
 */
class CertificateService {
  /** Singleflight per internshipId untuk mencegah double-upload PDF R2 bila klik ganda. */
  private readonly inFlightGenerate = new Map<string, Promise<CertificateResponse>>();

  private readonly certificateInclude = {
    internship: {
      include: {
        department: { select: { id: true, code: true, name: true } },
        officeLocation: { select: { id: true, name: true, address: true } },
        internProfile: {
          select: {
            id: true,
            studentNumber: true,
            institution: { select: { id: true, name: true, shortName: true } },
            major: { select: { id: true, name: true } },
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        evaluation: {
          select: {
            id: true,
            finalScore: true,
            grade: true,
            status: true,
          },
        },
      },
    },
    template: { select: { id: true, name: true, isDefault: true } },
    file: {
      select: {
        id: true,
        originalName: true,
        fileName: true,
        mimeType: true,
        size: true,
        url: true,
      },
    },
    generatedBy: { select: { id: true, fullName: true, email: true } },
  } as const;

  /** Format tanggal ke bahasa Indonesia (ASCII-safe). */
  private formatDate(date: Date | null): string {
    if (!date) return '-';
    const months = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  }

  private serialize(certificate: any): CertificateResponse {
    const intern = certificate.internship?.internProfile?.user ?? null;
    const expiresAt = certificate.fileExpiresAt ? new Date(certificate.fileExpiresAt) : null;
    const hasActiveFile = Boolean(
      certificate.fileId &&
        !certificate.fileDeletedAt &&
        (!expiresAt || expiresAt.getTime() > Date.now()),
    );
    return {
      id: certificate.id,
      internshipId: certificate.internshipId,
      certificateNumber: certificate.certificateNumber,
      templateId: certificate.templateId,
      fileId: certificate.fileId,
      fileUrl: hasActiveFile ? (certificate.file?.url ?? null) : null,
      approvalStatus: certificate.approvalStatus ?? CertificateApprovalStatus.GENERATED,
      approvedById: certificate.approvedById,
      approvedAt: certificate.approvedAt,
      rejectionReason: certificate.rejectionReason,
      evaluationId: certificate.evaluationId,
      generatedById: certificate.generatedById,
      generatedBy: certificate.generatedBy?.fullName ?? null,
      generatedAt: certificate.generatedAt,
      verificationToken: certificate.verificationToken,
      fileExpiresAt: certificate.fileExpiresAt ?? null,
      fileDeletedAt: certificate.fileDeletedAt ?? null,
      hasActiveFile,
      createdAt: certificate.createdAt,
      internship: certificate.internship
        ? {
            id: certificate.internship.id,
            status: certificate.internship.status,
            actualStartDate: certificate.internship.actualStartDate,
            actualEndDate: certificate.internship.actualEndDate,
            department: certificate.internship.department,
            officeLocation: certificate.internship.officeLocation,
            intern: intern
              ? {
                  id: intern.id,
                  fullName: intern.fullName,
                  email: intern.email,
                  studentNumber: certificate.internship.internProfile?.studentNumber ?? null,
                }
              : null,
            evaluation: certificate.internship.evaluation
              ? {
                  id: certificate.internship.evaluation.id,
                  finalScore: Number(certificate.internship.evaluation.finalScore),
                  grade: certificate.internship.evaluation.grade ?? '-',
                  status: certificate.internship.evaluation.status,
                }
              : null,
          }
        : null,
    };
  }

  private serializeDetail(certificate: any): CertificateDetailResponse {
    return {
      ...this.serialize(certificate),
      file: certificate.file
        ? {
            id: certificate.file.id,
            originalName: certificate.file.originalName,
            fileName: certificate.file.fileName,
            mimeType: certificate.file.mimeType,
            size:
              certificate.file.size !== null && certificate.file.size !== undefined
                ? Number(certificate.file.size)
                : null,
            url: certificate.file.url,
          }
        : null,
      template: certificate.template,
    };
  }

  /** Cari sertifikat dengan include lengkap, atau lempar 404. */
  private async findById(id: string) {
    const certificate = await prisma.certificate.findUnique({
      where: { id },
      include: this.certificateInclude,
    });
    if (!certificate) {
      throw new NotFoundError('Certificate not found');
    }
    return certificate;
  }

  /**
   * Ambil template aktif (isDefault = true), fallback ke template pertama.
   */
  private async getActiveTemplate() {
    const defaultTemplate = await prisma.certificateTemplate.findFirst({
      where: { isDefault: true },
      orderBy: { createdAt: 'asc' },
    });
    if (defaultTemplate) return defaultTemplate;

    return prisma.certificateTemplate.findFirst({
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Alokasikan nomor sertifikat secara atomik & concurrency-safe dengan PostgreSQL advisory lock (OPT-007)
   */
  private async allocateCertificateNumber(
    internshipId: string,
    officeLocationId?: string | null,
    evaluationId?: string,
  ): Promise<string> {
    return prisma.$transaction(async (tx) => {
      // 1. Jika internship ini sudah memiliki certificateNumber (misal regenerate / placeholder), reuse nomor yang ada
      const existing = await tx.certificate.findUnique({
        where: { internshipId },
        select: { id: true, certificateNumber: true },
      });
      if (existing?.certificateNumber) {
        return existing.certificateNumber;
      }

      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      let officeCode = 'PST';
      let format = DEFAULT_CERT_FORMAT;

      const [office, officeSetting, globalSetting] = await Promise.all([
        officeLocationId
          ? tx.officeLocation.findUnique({ where: { id: officeLocationId } })
          : Promise.resolve(null),
        officeLocationId
          ? tx.certificateSetting.findUnique({ where: { officeLocationId } })
          : Promise.resolve(null),
        tx.certificateSetting.findFirst({
          where: { officeLocationId: null },
          orderBy: { updatedAt: 'desc' },
        }),
      ]);

      if (office?.name) {
        officeCode =
          office.name
            .replace(/[^a-zA-Z]/g, '')
            .slice(0, 3)
            .toUpperCase() || 'PST';
      }

      if (
        officeSetting &&
        officeSetting.isActive !== false &&
        officeSetting.certificateNumberFormat
      ) {
        format = officeSetting.certificateNumberFormat;
      } else if (globalSetting?.certificateNumberFormat) {
        format = globalSetting.certificateNumberFormat;
      }

      // 2. Advisory lock per unit kantor dan tahun untuk serialisasi penomoran tanpa collision
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cert_number_${officeCode}_${year}`}))`;

      const staticFormatted = format
        .replaceAll('{OFFICE_CODE}', officeCode)
        .replaceAll('{YEAR}', String(year))
        .replaceAll('{MONTH}', month);

      const hasNumPlaceholder = staticFormatted.includes('{NUM}');
      const numIndex = staticFormatted.indexOf('{NUM}');
      const beforeNum = hasNumPlaceholder ? staticFormatted.slice(0, numIndex) : staticFormatted;
      const afterNum = hasNumPlaceholder ? staticFormatted.slice(numIndex + '{NUM}'.length) : '';

      const existingNumbers = await tx.certificate.findMany({
        where: {
          certificateNumber: {
            ...(beforeNum ? { startsWith: beforeNum } : {}),
            ...(afterNum ? { endsWith: afterNum } : {}),
          },
        },
        select: { certificateNumber: true },
      });

      let maxSeq = 0;
      for (const row of existingNumbers) {
        const val = row.certificateNumber;
        if (!val) continue;
        if (beforeNum && !val.startsWith(beforeNum)) continue;
        if (afterNum && !val.endsWith(afterNum)) continue;
        const middle = val.slice(
          beforeNum.length,
          afterNum ? val.length - afterNum.length : undefined,
        );
        const parsed = Number.parseInt(middle.replace(/[^0-9]/g, ''), 10);
        if (Number.isFinite(parsed) && parsed > maxSeq) {
          maxSeq = parsed;
        }
      }

      const nextNum = Math.max(maxSeq, existingNumbers.length) + 1;
      const numStr = String(nextNum).padStart(4, '0');
      const newCertNumber = hasNumPlaceholder
        ? staticFormatted.replaceAll('{NUM}', numStr)
        : `${staticFormatted}-${numStr}`;

      // 3. Pesan/reserve record sertifikat dengan nomor ini agar transaksi berikutnya langsung menghitungnya
      await tx.certificate.upsert({
        where: { internshipId },
        update: {
          certificateNumber: newCertNumber,
        },
        create: {
          internshipId,
          certificateNumber: newCertNumber,
          approvalStatus: CertificateApprovalStatus.WAITING_EVALUATION,
          evaluationId,
        },
      });

      return newCertNumber;
    });
  }

  /** Upload file PDF sertifikat lewat FileService (prefix `sertifikat/`). */
  private async createPdfFile(uploadedById: string, fileName: string, buffer: Buffer) {
    return FileService.upload(uploadedById, {
      originalName: fileName,
      mimeType: 'application/pdf',
      size: buffer.length,
      buffer,
      folder: 'sertifikat',
    });
  }

  // ─── Multi-Office Certificate Settings & Layout (PostgreSQL DB) ───

  /** Membaca fallback baca-saja dari file legacy JSON bila belum ada baris global di DB. */
  private readLegacyJsonDefaults(): CertificateSettings {
    try {
      if (fs.existsSync(SETTINGS_FILE_PATH)) {
        const raw = fs.readFileSync(SETTINGS_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as CertificateSettings;
        return {
          signerName: parsed.signerName?.trim() || DEFAULT_SIGNER_NAME,
          signerRole: parsed.signerRole?.trim() || DEFAULT_SIGNER_ROLE,
          templateUrl: parsed.templateUrl || '',
          certificateNumberFormat: parsed.certificateNumberFormat || DEFAULT_CERT_FORMAT,
          layout: sanitizeLayout(parsed.layout) ?? undefined,
        };
      }
    } catch {
      // fallback default
    }
    return {
      signerName: DEFAULT_SIGNER_NAME,
      signerRole: DEFAULT_SIGNER_ROLE,
      templateUrl: '',
      certificateNumberFormat: DEFAULT_CERT_FORMAT,
    };
  }

  private async validateActiveFileId(fileId: string | null | undefined, label: string) {
    if (!fileId) return;
    const file = await prisma.file.findUnique({
      where: { id: fileId },
      select: { id: true, deletedAt: true },
    });
    if (!file || file.deletedAt) {
      throw new BadRequestError(`${label} tidak ditemukan atau sudah dihapus`);
    }
  }

  private async findGlobalSettingRecord() {
    return prisma.certificateSetting.findFirst({
      where: { officeLocationId: null },
      include: CERTIFICATE_SETTING_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
  }

  public async getSettingForOffice(
    officeLocationId?: string | null,
  ): Promise<EffectiveCertificateSetting> {
    const normalizedOfficeId = officeLocationId?.trim() || null;

    const [officeRecord, globalRecord, officeMeta] = await Promise.all([
      normalizedOfficeId
        ? prisma.certificateSetting.findUnique({
            where: { officeLocationId: normalizedOfficeId },
            include: CERTIFICATE_SETTING_INCLUDE,
          })
        : Promise.resolve(null),
      this.findGlobalSettingRecord(),
      normalizedOfficeId
        ? prisma.officeLocation.findUnique({
            where: { id: normalizedOfficeId },
            select: { id: true, name: true, address: true },
          })
        : Promise.resolve(null),
    ]);

    const legacy = globalRecord ? null : this.readLegacyJsonDefaults();
    const globalSignerName = globalRecord?.signerName || legacy?.signerName || DEFAULT_SIGNER_NAME;
    const globalSignerRole = globalRecord?.signerRole || legacy?.signerRole || DEFAULT_SIGNER_ROLE;
    const globalFormat =
      globalRecord?.certificateNumberFormat ||
      legacy?.certificateNumberFormat ||
      DEFAULT_CERT_FORMAT;
    const globalTemplateUrl =
      globalRecord?.templateFile?.url ?? globalRecord?.templateUrl ?? (legacy?.templateUrl || null);
    const globalTemplateFile = globalRecord?.templateFile
      ? globalRecord.templateFile
      : globalTemplateUrl
        ? {
            id: globalRecord?.templateFileId ?? undefined,
            url: globalTemplateUrl,
            originalName: null,
          }
        : null;
    const globalLayout =
      sanitizeLayout(globalRecord?.layout) ?? legacy?.layout ?? DEFAULT_CERTIFICATE_LAYOUT;

    if (!normalizedOfficeId) {
      return {
        id: globalRecord?.id ?? null,
        officeLocationId: null,
        officeLocation: null,
        signerName: globalSignerName,
        signerRole: globalSignerRole,
        stampFileId: globalRecord?.stampFileId ?? null,
        stampFile: globalRecord?.stampFile ?? null,
        templateFileId: globalRecord?.templateFileId ?? null,
        templateFile: globalTemplateFile,
        templateUrl: globalTemplateUrl,
        isTemplateInherited: false,
        layout: globalLayout,
        isLayoutInherited: false,
        certificateNumberFormat: globalFormat,
        isActive: globalRecord?.isActive ?? true,
      };
    }

    const activeOffice = officeRecord && officeRecord.isActive !== false ? officeRecord : null;
    const ownTemplateFile = activeOffice?.templateFile ?? null;
    const ownLayout = sanitizeLayout(activeOffice?.layout);
    const effectiveTemplateFile = ownTemplateFile ?? globalTemplateFile;
    const effectiveTemplateUrl = effectiveTemplateFile?.url ?? null;

    return {
      id: activeOffice?.id ?? null,
      officeLocationId: normalizedOfficeId,
      officeLocation: activeOffice?.officeLocation ?? officeMeta ?? null,
      signerName: activeOffice?.signerName || globalSignerName,
      signerRole: activeOffice?.signerRole || globalSignerRole,
      stampFileId: activeOffice?.stampFileId ?? null,
      stampFile: activeOffice?.stampFile ?? null,
      templateFileId: activeOffice?.templateFileId ?? null,
      templateFile: effectiveTemplateFile,
      templateUrl: effectiveTemplateUrl,
      isTemplateInherited: Boolean(!ownTemplateFile && effectiveTemplateUrl),
      layout: ownLayout ?? globalLayout,
      isLayoutInherited: !ownLayout,
      certificateNumberFormat: activeOffice?.certificateNumberFormat || globalFormat,
      isActive: officeRecord?.isActive ?? true,
    };
  }

  /** Kota (untuk "Kota, tanggal") & nama unit (untuk paragraf) dari data kantor. */
  private resolveOfficeLabels(
    office?: { name?: string | null; address?: string | null; city?: string | null } | null,
  ): { cityName: string; unitName: string } {
    const title = (v: string) =>
      v
        .toLowerCase()
        .replace(/(^|\s)\S/g, (m) => m.toUpperCase())
        .trim();

    let city = office?.city?.trim() || '';
    if (!city && office?.address) {
      const m = /(?:Kota|Kabupaten|Kab\.?)\s+([^,]+)/i.exec(office.address);
      if (m?.[1]) city = m[1].trim();
    }
    if (!city) city = 'Banda Aceh';

    const name = office?.name?.trim() ?? '';
    const uid = /UID\s+(.+)$/i.exec(name);
    const unitName = uid?.[1]
      ? `Unit Induk Distribusi ${title(uid[1])}`
      : name
        ? title(name)
        : 'Unit Induk Distribusi Aceh';
    return { cityName: title(city), unitName };
  }

  /** Layout Builder tersimpan di PostgreSQL (override kantor -> global -> default). */
  public async getLayout(officeLocationId?: string | null): Promise<CertificateLayoutField[]> {
    const effective = await this.getSettingForOffice(officeLocationId);
    return effective.layout;
  }

  public async saveLayout(
    input: unknown,
    officeLocationId?: string | null,
  ): Promise<CertificateLayoutField[]> {
    const layout = sanitizeLayout(input);
    if (!layout) throw new BadRequestError('Format layout sertifikat tidak valid');

    const normalizedOfficeId = officeLocationId?.trim() || null;
    if (normalizedOfficeId) {
      const office = await prisma.officeLocation.findUnique({
        where: { id: normalizedOfficeId },
        select: { id: true },
      });
      if (!office) {
        throw new NotFoundError('Lokasi kantor tidak ditemukan');
      }
    }

    const globalDefaults = await this.getSettings();
    const layoutJson = layout as unknown as Prisma.InputJsonValue;

    await prisma.$transaction(async (tx) => {
      const existing = normalizedOfficeId
        ? await tx.certificateSetting.findUnique({
            where: { officeLocationId: normalizedOfficeId },
          })
        : await tx.certificateSetting.findFirst({
            where: { officeLocationId: null },
            orderBy: { updatedAt: 'desc' },
          });

      if (existing) {
        await tx.certificateSetting.update({
          where: { id: existing.id },
          data: { layout: layoutJson },
        });
      } else {
        await tx.certificateSetting.create({
          data: {
            officeLocationId: normalizedOfficeId,
            signerName: globalDefaults.signerName,
            signerRole: globalDefaults.signerRole,
            certificateNumberFormat: globalDefaults.certificateNumberFormat || DEFAULT_CERT_FORMAT,
            layout: layoutJson,
            isActive: true,
          },
        });
      }
    });

    return layout;
  }

  public async getSettings(): Promise<CertificateSettings> {
    const globalRecord = await this.findGlobalSettingRecord();
    if (globalRecord) {
      return {
        id: globalRecord.id,
        signerName: globalRecord.signerName || DEFAULT_SIGNER_NAME,
        signerRole: globalRecord.signerRole || DEFAULT_SIGNER_ROLE,
        templateFileId: globalRecord.templateFileId ?? null,
        templateUrl: globalRecord.templateFile?.url ?? globalRecord.templateUrl ?? '',
        templateFile: globalRecord.templateFile ?? null,
        certificateNumberFormat: globalRecord.certificateNumberFormat || DEFAULT_CERT_FORMAT,
        layout: sanitizeLayout(globalRecord.layout) ?? undefined,
      };
    }

    const legacy = this.readLegacyJsonDefaults();
    return {
      id: null,
      signerName: legacy.signerName,
      signerRole: legacy.signerRole,
      templateFileId: null,
      templateUrl: legacy.templateUrl || '',
      templateFile: null,
      certificateNumberFormat: legacy.certificateNumberFormat || DEFAULT_CERT_FORMAT,
      layout: legacy.layout,
    };
  }

  public async saveGeneralSettings(
    body: UpdateCertificateSettingsBody,
  ): Promise<CertificateSettings> {
    const trimmedSignerName = body.signerName !== undefined ? body.signerName.trim() : undefined;
    const trimmedSignerRole = body.signerRole !== undefined ? body.signerRole.trim() : undefined;

    if (trimmedSignerName !== undefined && trimmedSignerName.length < 2) {
      throw new BadRequestError('Nama pejabat penanggung jawab minimal 2 karakter');
    }
    if (trimmedSignerRole !== undefined && trimmedSignerRole.length < 2) {
      throw new BadRequestError('Jabatan pejabat minimal 2 karakter');
    }

    let nextTemplateUrl: string | null | undefined;
    let nextTemplateFileId: string | null | undefined = body.templateFileId;

    if (body.templateUrl !== undefined) {
      const cleanedUrl = body.templateUrl.trim();
      if (!cleanedUrl) {
        nextTemplateUrl = null;
        nextTemplateFileId = null;
      } else {
        if (!isAllowedR2Key(cleanedUrl)) {
          throw new BadRequestError(
            'URL template sertifikat harus berasal dari penyimpanan R2 SIMAD',
          );
        }
        nextTemplateUrl = cleanedUrl;
        if (nextTemplateFileId === undefined) {
          const matchedFile = await prisma.file.findFirst({
            where: { url: cleanedUrl, deletedAt: null },
            select: { id: true },
          });
          if (matchedFile) {
            nextTemplateFileId = matchedFile.id;
          }
        }
      }
    }

    if (nextTemplateFileId) {
      await this.validateActiveFileId(nextTemplateFileId, 'File template sertifikat');
    }

    const legacy = this.readLegacyJsonDefaults();
    let previousTemplateFileId: string | null = null;

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.certificateSetting.findFirst({
        where: { officeLocationId: null },
        orderBy: { updatedAt: 'desc' },
      });
      previousTemplateFileId = existing?.templateFileId ?? null;

      if (existing) {
        return tx.certificateSetting.update({
          where: { id: existing.id },
          data: {
            ...(trimmedSignerName !== undefined && { signerName: trimmedSignerName }),
            ...(trimmedSignerRole !== undefined && { signerRole: trimmedSignerRole }),
            ...(nextTemplateFileId !== undefined && { templateFileId: nextTemplateFileId || null }),
            ...(nextTemplateUrl !== undefined && { templateUrl: nextTemplateUrl }),
            ...(body.certificateNumberFormat !== undefined && {
              certificateNumberFormat: body.certificateNumberFormat.trim() || DEFAULT_CERT_FORMAT,
            }),
          },
          include: CERTIFICATE_SETTING_INCLUDE,
        });
      }

      return tx.certificateSetting.create({
        data: {
          officeLocationId: null,
          signerName: trimmedSignerName ?? legacy.signerName,
          signerRole: trimmedSignerRole ?? legacy.signerRole,
          templateFileId: nextTemplateFileId || null,
          templateUrl: nextTemplateUrl ?? (legacy.templateUrl || null),
          layout: legacy.layout
            ? (legacy.layout as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
          certificateNumberFormat:
            body.certificateNumberFormat?.trim() ||
            legacy.certificateNumberFormat ||
            DEFAULT_CERT_FORMAT,
          isActive: true,
        },
        include: CERTIFICATE_SETTING_INCLUDE,
      });
    });

    if (previousTemplateFileId && previousTemplateFileId !== saved.templateFileId) {
      await FileService.removeIfUnreferenced(previousTemplateFileId).catch(() => null);
    }

    return {
      id: saved.id,
      signerName: saved.signerName,
      signerRole: saved.signerRole,
      templateFileId: saved.templateFileId ?? null,
      templateUrl: saved.templateFile?.url ?? saved.templateUrl ?? '',
      templateFile: saved.templateFile ?? null,
      certificateNumberFormat: saved.certificateNumberFormat || DEFAULT_CERT_FORMAT,
      layout: sanitizeLayout(saved.layout) ?? undefined,
    };
  }

  public async listOfficeSettings() {
    return prisma.certificateSetting.findMany({
      where: { officeLocationId: { not: null } },
      include: CERTIFICATE_SETTING_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  public async upsertOfficeSetting(body: UpsertCertificateSettingBody) {
    const {
      officeLocationId,
      signerName,
      signerRole,
      stampFileId,
      templateFileId,
      layout,
      certificateNumberFormat,
      isActive,
    } = body;

    const trimmedName = signerName.trim();
    const trimmedRole = signerRole.trim();
    if (trimmedName.length < 2 || trimmedRole.length < 2) {
      throw new BadRequestError('Nama dan jabatan pejabat pengesahan minimal 2 karakter');
    }

    const office = await prisma.officeLocation.findUnique({
      where: { id: officeLocationId },
      select: { id: true },
    });
    if (!office) {
      throw new NotFoundError('Lokasi kantor tidak ditemukan');
    }

    await Promise.all([
      this.validateActiveFileId(templateFileId, 'File template sertifikat'),
      this.validateActiveFileId(stampFileId, 'File stempel'),
    ]);

    const sanitizedLayout =
      layout !== undefined && layout !== null ? sanitizeLayout(layout) : undefined;
    if (layout !== undefined && layout !== null && !sanitizedLayout) {
      throw new BadRequestError('Format layout sertifikat tidak valid');
    }

    let previousTemplateFileId: string | null = null;

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.certificateSetting.findUnique({
        where: { officeLocationId },
      });
      previousTemplateFileId = existing?.templateFileId ?? null;

      return tx.certificateSetting.upsert({
        where: { officeLocationId },
        update: {
          signerName: trimmedName,
          signerRole: trimmedRole,
          signatureFileId: null,
          ...(stampFileId !== undefined && { stampFileId: stampFileId || null }),
          ...(templateFileId !== undefined && { templateFileId: templateFileId || null }),
          ...(layout !== undefined && {
            layout:
              layout === null
                ? Prisma.DbNull
                : (sanitizedLayout as unknown as Prisma.InputJsonValue),
          }),
          ...(certificateNumberFormat !== undefined && {
            certificateNumberFormat: certificateNumberFormat.trim() || DEFAULT_CERT_FORMAT,
          }),
          ...(isActive !== undefined && { isActive }),
        },
        create: {
          officeLocationId,
          signerName: trimmedName,
          signerRole: trimmedRole,
          signatureFileId: null,
          stampFileId: stampFileId || null,
          templateFileId: templateFileId || null,
          layout: sanitizedLayout
            ? (sanitizedLayout as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
          certificateNumberFormat: certificateNumberFormat?.trim() || DEFAULT_CERT_FORMAT,
          isActive: isActive ?? true,
        },
        include: CERTIFICATE_SETTING_INCLUDE,
      });
    });

    if (previousTemplateFileId && previousTemplateFileId !== saved.templateFileId) {
      await FileService.removeIfUnreferenced(previousTemplateFileId).catch(() => null);
    }

    return {
      ...saved,
      templateUrl: saved.templateFile?.url ?? null,
      layout: sanitizeLayout(saved.layout) ?? undefined,
    };
  }

  // ─── Multi-Gate Approval Workflow ──────────────────────────────────

  /**
   * Mengambil daftar sertifikat yang menunggu persetujuan HR Admin.
   * Hanya peserta dengan status COMPLETED dan evaluasi FINAL.
   */
  public async getPendingApprovals(query: CertificateQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {
      status: InternshipStatus.COMPLETED,
      evaluation: {
        status: 'FINAL',
      },
      // Sembunyikan yang sudah diproses (diterbitkan / ditolak)
      NOT: {
        certificate: {
          is: {
            approvalStatus: {
              in: [CertificateApprovalStatus.GENERATED, CertificateApprovalStatus.REJECTED],
            },
          },
        },
      },
    };

    if (query.officeLocationId) {
      where.officeLocationId = query.officeLocationId;
    }

    if (query.departmentId) {
      where.departmentId = query.departmentId;
    }

    if (query.keyword) {
      const kw = query.keyword.trim();
      where.internProfile = {
        user: { fullName: { contains: kw, mode: 'insensitive' } },
      };
    }

    const [total, internships] = await Promise.all([
      prisma.internship.count({ where }),
      prisma.internship.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          department: { select: { id: true, code: true, name: true } },
          officeLocation: { select: { id: true, name: true, address: true } },
          internProfile: {
            select: {
              id: true,
              studentNumber: true,
              institution: { select: { id: true, name: true } },
              major: { select: { id: true, name: true } },
              user: { select: { id: true, fullName: true, email: true } },
            },
          },
          evaluation: {
            include: {
              supervisor: { select: { id: true, fullName: true, email: true } },
            },
          },
          certificate: {
            include: {
              file: { select: { id: true, url: true, originalName: true } },
              approvedBy: { select: { id: true, fullName: true } },
            },
          },
        },
      }),
    ]);

    const breakdownMap = await evaluationService.getAttendanceBreakdownsByInternshipIds(
      internships.map((item) => ({ id: item.id, status: item.status })),
    );

    const enriched = internships.map((item) => {
      const attendanceSummary =
        breakdownMap.get(item.id) ??
        evaluationService.computeDisciplineScoreFromAttendances([], { cutoffDate: null });
      const evaluation = item.evaluation
        ? evaluationService.serializeEvaluation(item.evaluation, attendanceSummary, false)
        : null;
      return {
        ...item,
        attendanceSummary,
        evaluation,
      };
    });

    return {
      data: enriched,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * HR Admin menyetujui penerbitan sertifikat (Status: APPROVED) dan otomatis membuat PDF.
   */
  public async approve(certificateIdOrInternshipId: string, hrAdminUserId: string) {
    const cert = await prisma.certificate.findFirst({
      where: {
        OR: [{ id: certificateIdOrInternshipId }, { internshipId: certificateIdOrInternshipId }],
      },
      include: this.certificateInclude,
    });

    const internshipId = cert?.internshipId ?? certificateIdOrInternshipId;

    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        evaluation: true,
        internProfile: {
          select: {
            userId: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    if (!internship) throw new NotFoundError('Data magang tidak ditemukan');

    if (internship.status !== InternshipStatus.COMPLETED) {
      throw new BadRequestError(
        'Sertifikat hanya dapat disetujui untuk magang yang telah berstatus COMPLETED',
      );
    }

    if (!internship.evaluation || internship.evaluation.status !== 'FINAL') {
      throw new BadRequestError(
        'Sertifikat memerlukan evaluasi supervisor yang bernilai FINAL sebelum disetujui',
      );
    }

    // Generate certificate & set approval status APPROVED -> GENERATED
    const generated = await this.generate(hrAdminUserId, { internshipId }, true);

    const internUser = internship.internProfile?.user;
    const internUserId = internship.internProfile?.userId ?? internUser?.id;
    if (internUserId) {
      await notificationService
        .send(hrAdminUserId, {
          userIds: [internUserId],
          typeCode: 'CERTIFICATE_APPROVED',
          title: 'Sertifikat Disetujui & Diterbitkan',
          message: `Sertifikat magang Anda telah diterbitkan dengan kode verifikasi ${generated.verificationToken}. Unduh PDF sebelum masa simpan 15 hari berakhir.`,
        })
        .catch(() => null);
    }
    if (internUser?.email) {
      await sendCertificateStatusEmail({
        to: internUser.email,
        recipientName: internUser.fullName || 'Peserta Magang',
        variant: 'APPROVED',
        certificateNumber: generated.certificateNumber,
        verificationCode: generated.verificationToken,
        expiresAt: generated.fileExpiresAt ? new Date(generated.fileExpiresAt) : null,
      }).catch((err) => {
        getLogger().warn(
          { err, internshipId },
          '[certificate-approve] Gagal mengirim email terbit sertifikat',
        );
      });
    }

    return generated;
  }

  /**
   * Alokasikan kode verifikasi pribadi unik ringkas (`SIMAD-XXXX-XXXX`).
   */
  private async allocateUniqueVerificationCode(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const code = generatePersonalVerificationCode();
      const existing = await prisma.certificate.findUnique({
        where: { verificationToken: code },
        select: { id: true },
      });
      if (!existing) return code;
    }
    throw new AppError(500, 'Gagal membuat kode verifikasi sertifikat unik');
  }

  /**
   * HR Admin menolak penerbitan sertifikat.
   */
  public async reject(certificateIdOrInternshipId: string, hrAdminUserId: string, reason: string) {
    let cert = await prisma.certificate.findFirst({
      where: {
        OR: [{ id: certificateIdOrInternshipId }, { internshipId: certificateIdOrInternshipId }],
      },
    });

    const trimmedReason = reason.trim();
    if (!cert) {
      cert = await prisma.certificate.create({
        data: {
          internshipId: certificateIdOrInternshipId,
          approvalStatus: CertificateApprovalStatus.REJECTED,
          approvedById: hrAdminUserId,
          approvedAt: new Date(),
          rejectionReason: trimmedReason,
        },
      });
    } else {
      cert = await prisma.certificate.update({
        where: { id: cert.id },
        data: {
          approvalStatus: CertificateApprovalStatus.REJECTED,
          approvedById: hrAdminUserId,
          approvedAt: new Date(),
          rejectionReason: trimmedReason,
        },
      });
    }

    if (cert.internshipId && typeof prisma.internship?.findUnique === 'function') {
      try {
        const internship = await prisma.internship.findUnique({
          where: { id: cert.internshipId },
          include: {
            internProfile: {
              select: {
                user: { select: { id: true, fullName: true, email: true } },
              },
            },
            supervisorAssignments: {
              where: { isActive: true },
              select: {
                supervisor: { select: { id: true, fullName: true, email: true } },
              },
            },
          },
        });
        const internUser = internship?.internProfile?.user;
        const mentorUser = internship?.supervisorAssignments?.[0]?.supervisor;
        const targetIds = [internUser?.id, mentorUser?.id].filter((v): v is string => Boolean(v));
        if (targetIds.length > 0 && typeof notificationService?.send === 'function') {
          await notificationService
            .send(hrAdminUserId, {
              userIds: targetIds,
              typeCode: 'CERTIFICATE_REJECTED',
              title: 'Penerbitan Sertifikat Ditolak HR',
              message: `Penerbitan sertifikat ${internUser?.fullName ?? 'peserta'} ditolak oleh HR Admin. Alasan: ${trimmedReason}`,
            })
            .catch(() => null);
        }
        if (internUser?.email) {
          await sendCertificateStatusEmail({
            to: internUser.email,
            recipientName: internUser.fullName || 'Peserta Magang',
            variant: 'REJECTED',
            reason: trimmedReason,
          }).catch(() => null);
        }
        if (mentorUser?.email) {
          await sendCertificateStatusEmail({
            to: mentorUser.email,
            recipientName: mentorUser.fullName || 'Mentor Pembimbing',
            internName: internUser?.fullName ?? null,
            variant: 'REJECTED',
            reason: trimmedReason,
          }).catch(() => null);
        }
      } catch {
        // Best-effort notification/email on certificate reject
      }
    }

    return cert;
  }

  // ─── Generate Certificate Engine ───────────────────────────────────

  public async generate(
    userId: string,
    body: GenerateCertificateBody,
    isDirectApproval = false,
    isRegenerate = false,
  ): Promise<CertificateResponse> {
    const existingInFlight = this.inFlightGenerate.get(body.internshipId);
    if (existingInFlight) {
      return existingInFlight;
    }

    const promise = this.executeGenerate(userId, body, isDirectApproval, isRegenerate).finally(
      () => {
        this.inFlightGenerate.delete(body.internshipId);
      },
    );
    this.inFlightGenerate.set(body.internshipId, promise);
    return promise;
  }

  public async regenerate(
    certificateId: string,
    hrAdminUserId: string,
  ): Promise<CertificateResponse> {
    const cert = await this.findById(certificateId);
    if (!cert.internshipId) {
      throw new BadRequestError('Sertifikat tidak tertaut dengan data magang yang valid');
    }

    const regenerated = await this.generate(
      hrAdminUserId,
      { internshipId: cert.internshipId },
      true,
      true,
    );

    const internUser = cert.internship?.internProfile?.user;
    const internUserId = internUser?.id;
    if (internUserId) {
      await notificationService
        .send(hrAdminUserId, {
          userIds: [internUserId],
          typeCode: 'CERTIFICATE_REGENERATED',
          title: 'File PDF Sertifikat Diterbitkan Ulang',
          message: `File PDF sertifikat (${regenerated.certificateNumber}) tersedia kembali selama 15 hari ke depan (Kode QR: ${regenerated.verificationToken}).`,
        })
        .catch(() => null);
    }
    if (internUser?.email) {
      await sendCertificateStatusEmail({
        to: internUser.email,
        recipientName: internUser.fullName || 'Peserta Magang',
        variant: 'REGENERATED',
        certificateNumber: regenerated.certificateNumber,
        verificationCode: regenerated.verificationToken,
        expiresAt: regenerated.fileExpiresAt ? new Date(regenerated.fileExpiresAt) : null,
      }).catch((err) => {
        getLogger().warn(
          { err, certificateId },
          '[certificate-regenerate] Gagal mengirim email regenerasi sertifikat',
        );
      });
    }

    return regenerated;
  }

  private async executeGenerate(
    userId: string,
    body: GenerateCertificateBody,
    isDirectApproval = false,
    isRegenerate = false,
  ): Promise<CertificateResponse> {
    const internship = (await prisma.internship.findUnique({
      where: { id: body.internshipId },
      include: {
        certificate: true,
        evaluation: true,
        department: { select: { id: true, code: true, name: true } },
        officeLocation: { select: { id: true, name: true, address: true } },
        internProfile: {
          select: {
            id: true,
            studentNumber: true,
            institution: { select: { id: true, name: true } },
            major: { select: { id: true, name: true } },
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    })) as any;

    if (!internship) {
      throw new NotFoundError('Internship not found');
    }

    if (internship.status !== InternshipStatus.COMPLETED) {
      throw new BadRequestError(
        `Sertifikat hanya dapat diterbitkan untuk status COMPLETED (Status saat ini: ${internship.status})`,
      );
    }

    if (!internship.evaluation || internship.evaluation.status !== 'FINAL') {
      throw new BadRequestError('Sertifikat memerlukan evaluasi supervisor yang bernilai FINAL.');
    }

    // Ambil setting sertifikat khusus kantor magang ini
    const officeSetting = await this.getSettingForOffice(internship.officeLocationId);
    // Alokasi nomor sertifikat secara atomik & concurrency-safe (OPT-007)
    const certificateNumber = await this.allocateCertificateNumber(
      internship.id,
      internship.officeLocationId,
      internship.evaluation?.id,
    );
    const existingToken = internship.certificate?.verificationToken;
    const verificationToken =
      isRegenerate && existingToken ? existingToken : await this.allocateUniqueVerificationCode();
    const verificationUrl = buildFrontendUrl(`/verify/${verificationToken}`);
    const template = await this.getActiveTemplate();

    const internName = internship.internProfile?.user?.fullName ?? '-';
    const studentNumber = internship.internProfile?.studentNumber ?? '-';
    const institutionName = internship.internProfile?.institution?.name ?? '-';
    const departmentName = internship.department?.name ?? '-';
    const { cityName, unitName } = this.resolveOfficeLabels(internship.officeLocation);

    const predicate = evaluationService.getGradePredicate(internship.evaluation?.grade);
    const gradeLabel = predicate !== '-' ? predicate : undefined;

    const now = new Date();
    // Generate PDF QR-only menggunakan setting & layout efektif kantor terkait (di luar transaksi DB)
    const pdfBuffer = await generateCertificatePdf({
      certificateNumber,
      internName,
      studentNumber,
      institutionName,
      departmentName,
      startDate: this.formatDate(internship.actualStartDate ?? null),
      endDate: this.formatDate(internship.actualEndDate ?? null),
      issueDate: this.formatDate(now),
      verificationToken,
      verificationUrl,
      cityName,
      unitName,
      signerName: officeSetting.signerName,
      signerRole: officeSetting.signerRole,
      templateUrl: officeSetting.templateFile?.url ?? officeSetting.templateUrl ?? undefined,
      layout: officeSetting.layout?.length ? officeSetting.layout : DEFAULT_CERTIFICATE_LAYOUT,
      gradeLabel,
    });

    const previousFileId = internship.certificate?.fileId ?? null;
    const fileName = `certificate-${certificateNumber.replace(/[\/\\]/g, '-')}.pdf`;
    const file = await this.createPdfFile(userId, fileName, pdfBuffer);
    const fileExpiresAt = new Date(now.getTime() + CERTIFICATE_RETENTION_DAYS * DAY_MS);

    // Simpan data sertifikat dengan failure compensation (OPT-007)
    try {
      const certificate = await prisma.$transaction(async (tx) => {
        const created = await tx.certificate.upsert({
          where: { internshipId: internship.id },
          update: {
            certificateNumber,
            templateId: template?.id ?? null,
            fileId: file.id,
            generatedById: userId,
            generatedAt: now,
            verificationToken,
            fileExpiresAt,
            fileDeletedAt: null,
            expiryReminderSentAt: null,
            approvalStatus: CertificateApprovalStatus.GENERATED,
            evaluationId: internship.evaluation!.id,
            approvedById: isDirectApproval ? userId : undefined,
            approvedAt: isDirectApproval ? now : undefined,
            rejectionReason: null,
          },
          create: {
            internshipId: internship.id,
            certificateNumber,
            templateId: template?.id ?? null,
            fileId: file.id,
            generatedById: userId,
            generatedAt: now,
            verificationToken,
            fileExpiresAt,
            fileDeletedAt: null,
            expiryReminderSentAt: null,
            approvalStatus: CertificateApprovalStatus.GENERATED,
            evaluationId: internship.evaluation!.id,
            approvedById: isDirectApproval ? userId : undefined,
            approvedAt: isDirectApproval ? now : undefined,
          },
          include: this.certificateInclude,
        });

        if ((tx as { auditLog?: { create?: unknown } }).auditLog?.create) {
          await createAuditLog(tx, {
            userId,
            module: 'CERTIFICATE',
            action: isRegenerate ? 'REGENERATE' : 'GENERATE',
            tableName: 'certificates',
            recordId: created.id,
            newData: {
              certificateNumber,
              verificationToken,
              fileExpiresAt: fileExpiresAt.toISOString(),
            },
          });
        }

        return created;
      });

      if (previousFileId && previousFileId !== file.id) {
        await FileService.removeIfUnreferenced(previousFileId).catch(() => null);
      }

      return this.serialize(certificate);
    } catch (error) {
      // Failure compensation: hapus file yang sudah diunggah agar tidak menjadi orphan file di DB dan R2 (OPT-007)
      await prisma.file.delete({ where: { id: file.id } }).catch(() => null);
      if (file.url) {
        await deleteFromR2(file.url).catch(() => null);
      }
      throw error;
    }
  }

  /**
   * Menyesuaikan sertifikat jika terjadi perpanjangan magang.
   */
  public async syncCertificateEndDate(internshipId: string, _newEndDate: Date, userId: string) {
    const cert = await prisma.certificate.findUnique({
      where: { internshipId },
    });
    if (!cert) return;

    return this.generate(userId, { internshipId }, true);
  }

  // ─── 17.1 Get My Certificate ──────────────────────────────────────

  public async getMyCertificate(userId: string) {
    const profile = await prisma.internProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundError('Intern profile not found');
    }

    const internship = await prisma.internship.findFirst({
      where: {
        internProfileId: profile.id,
        status: {
          in: [
            InternshipStatus.COMPLETED,
            InternshipStatus.CERTIFICATE_GENERATED,
            InternshipStatus.ARCHIVED,
          ],
        },
      },
      orderBy: { updatedAt: 'desc' },
      include: { certificate: { include: this.certificateInclude } },
    });

    if (!internship || !internship.certificate) {
      return null;
    }

    return this.serializeDetail(internship.certificate);
  }

  // ─── Direct PDF Download (Stream R2 dengan Cek Retensi 15 Hari) ────

  public async getCertificatePdf(
    certificateId: string,
    user: AuthUser,
  ): Promise<{
    stream: ReadableStream;
    contentType: string;
    contentLength?: number;
    certificateNumber: string;
  }> {
    const certificate = await this.findById(certificateId);

    if (user.roles.some((r) => r.toLowerCase() === 'intern')) {
      const ownerId = certificate.internship?.internProfile?.user?.id ?? null;
      if (ownerId !== user.id) {
        throw new AppError(403, 'Access denied. You can only download your own certificate');
      }
    }

    const isExpired = Boolean(
      certificate.fileExpiresAt && new Date(certificate.fileExpiresAt).getTime() <= Date.now(),
    );
    if (certificate.fileDeletedAt || !certificate.fileId || isExpired) {
      throw new AppError(
        410,
        'Masa simpan file PDF sertifikat (15 hari) di penyimpanan R2 telah berakhir. Verifikasi keaslian via QR Code tetap aktif; hubungi Admin HR jika membutuhkan penerbitan ulang.',
      );
    }

    try {
      const fileStream = await FileService.getFileStream(certificate.fileId);
      return {
        stream: fileStream.stream,
        contentType: fileStream.contentType,
        contentLength: fileStream.contentLength,
        certificateNumber: certificate.certificateNumber ?? 'certificate',
      };
    } catch (error) {
      if (error instanceof AppError && error.status === 404) {
        throw new AppError(
          410,
          'Berkas PDF sertifikat tidak lagi tersedia di penyimpanan R2. Hubungi Admin HR untuk penerbitan ulang.',
        );
      }
      throw error;
    }
  }

  public async downloadMyCertificate(userId: string, user: AuthUser) {
    const cert = await this.getMyCertificate(userId);
    if (!cert) {
      throw new NotFoundError('Certificate not found or internship is not yet completed');
    }
    return this.getCertificatePdf(cert.id, user);
  }

  // ─── 17.3 Certificate Detail ──────────────────────────────────────

  public async getById(id: string, userId?: string, roles?: string[]) {
    const certificate = await this.findById(id);

    if (
      roles &&
      !roles.some((r) => r.toLowerCase() === 'hr_admin') &&
      roles.some((r) => r.toLowerCase() === 'intern')
    ) {
      const ownerId = certificate.internship?.internProfile?.user?.id ?? null;
      if (ownerId !== userId) {
        throw new AppError(403, 'Access denied. You can only view your own certificate');
      }
    }

    return this.serializeDetail(certificate);
  }

  // ─── 17.2 Download Certificate ────────────────────────────────────

  public async download(id: string, user: AuthUser) {
    const certificate = await this.findById(id);

    if (user.roles.some((r) => r.toLowerCase() === 'intern')) {
      const ownerId = certificate.internship?.internProfile?.user?.id ?? null;
      if (ownerId !== user.id) {
        throw new AppError(403, 'Access denied. You can only download your own certificate');
      }
    }

    if (!certificate.file?.url) {
      throw new NotFoundError('Certificate file not found');
    }

    return {
      fileUrl: certificate.file.url,
      certificateNumber: certificate.certificateNumber,
    };
  }

  // ─── 17.4 List Certificates (HR Admin) ────────────────────────────

  public async list(query: CertificateQuery) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 10));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.approvalStatus) where.approvalStatus = query.approvalStatus;
    if (query.officeLocationId) where.internship = { officeLocationId: query.officeLocationId };
    if (query.departmentId) {
      where.internship = { ...(where.internship || {}), departmentId: query.departmentId };
    }
    if (query.keyword) {
      const kw = query.keyword.trim();
      where.OR = [
        { certificateNumber: { contains: kw, mode: 'insensitive' } },
        { verificationToken: { contains: kw, mode: 'insensitive' } },
        {
          internship: {
            internProfile: {
              user: { fullName: { contains: kw, mode: 'insensitive' } },
            },
          },
        },
      ];
    }

    const [certificates, total] = await Promise.all([
      prisma.certificate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: this.certificateInclude,
      }),
      prisma.certificate.count({ where }),
    ]);

    return {
      data: certificates.map((cert) => this.serialize(cert)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── 17.5 Verify Certificate (Permanen via QR & Kode Pribadi) ─────

  public async verify(verificationCode: string) {
    const normalized = verificationCode.trim();
    if (!normalized) {
      return {
        valid: false,
        message: 'Kode verifikasi tidak valid',
        certificate: null,
      };
    }

    const certificate = await prisma.certificate.findFirst({
      where: {
        OR: [
          { verificationToken: { equals: normalized, mode: 'insensitive' } },
          { certificateNumber: normalized },
        ],
      },
      include: this.certificateInclude,
    });

    if (!certificate || certificate.approvalStatus !== CertificateApprovalStatus.GENERATED) {
      return {
        valid: false,
        message: 'Sertifikat tidak ditemukan atau belum berstatus resmi terbit',
        certificate: null,
      };
    }

    const officeSetting = await this.getSettingForOffice(
      certificate.internship?.officeLocation?.id,
    );
    const { unitName } = this.resolveOfficeLabels(certificate.internship?.officeLocation);
    const intern = certificate.internship?.internProfile?.user ?? null;
    const internProfile = certificate.internship?.internProfile ?? null;
    const pdfAvailable = Boolean(
      certificate.fileId &&
        !certificate.fileDeletedAt &&
        (!certificate.fileExpiresAt || new Date(certificate.fileExpiresAt).getTime() > Date.now()),
    );

    return {
      valid: true,
      message: 'Sertifikat sah dan terverifikasi oleh sistem SIMAD PT PLN (Persero)',
      certificate: {
        certificateNumber: certificate.certificateNumber,
        verificationCode: certificate.verificationToken,
        recipientName: intern?.fullName ?? '-',
        studentNumber: internProfile?.studentNumber ?? '-',
        institutionName: internProfile?.institution?.name ?? '-',
        majorName: internProfile?.major?.name ?? '-',
        department: certificate.internship?.department?.name ?? '-',
        officeLocation: certificate.internship?.officeLocation?.name ?? '-',
        unitName,
        signerName: officeSetting.signerName,
        signerRole: officeSetting.signerRole,
        period: {
          startDate: certificate.internship?.actualStartDate,
          endDate: certificate.internship?.actualEndDate,
        },
        evaluation: certificate.internship?.evaluation
          ? {
              grade: certificate.internship.evaluation.grade,
              finalScore: Number(certificate.internship.evaluation.finalScore),
            }
          : null,
        issuedAt: certificate.generatedAt,
        pdfAvailable,
        fileExpiresAt: certificate.fileExpiresAt ?? null,
        fileDeletedAt: certificate.fileDeletedAt ?? null,
      },
    };
  }

  // ─── 17.6 Retensi 15 Hari Cloudflare R2 & Pengingat H-3 ────────────

  public async previewCertificateR2Retention(referenceDate = new Date()) {
    const reminderCutoff = new Date(
      referenceDate.getTime() + CERTIFICATE_REMINDER_WINDOW_DAYS * DAY_MS,
    );
    const legacyCutoff = new Date(referenceDate.getTime() - CERTIFICATE_RETENTION_DAYS * DAY_MS);

    const [expiringSoonCount, expiredCount] = await Promise.all([
      prisma.certificate.count({
        where: {
          fileDeletedAt: null,
          fileId: { not: null },
          expiryReminderSentAt: null,
          fileExpiresAt: { gt: referenceDate, lte: reminderCutoff },
        },
      }),
      prisma.certificate.count({
        where: {
          fileDeletedAt: null,
          fileId: { not: null },
          OR: [
            { fileExpiresAt: { lte: referenceDate } },
            { fileExpiresAt: null, generatedAt: { lte: legacyCutoff } },
          ],
        },
      }),
    ]);

    return {
      retentionDays: CERTIFICATE_RETENTION_DAYS,
      reminderWindowDays: CERTIFICATE_REMINDER_WINDOW_DAYS,
      expiringSoonCount,
      expiredCount,
      checkedAt: referenceDate.toISOString(),
    };
  }

  public async runCertificateR2RetentionJob(referenceDate = new Date()): Promise<{
    remindedCount: number;
    deletedCount: number;
    failedCount: number;
  }> {
    const reminderCutoff = new Date(
      referenceDate.getTime() + CERTIFICATE_REMINDER_WINDOW_DAYS * DAY_MS,
    );
    const legacyCutoff = new Date(referenceDate.getTime() - CERTIFICATE_RETENTION_DAYS * DAY_MS);

    let remindedCount = 0;
    let deletedCount = 0;
    let failedCount = 0;

    // 1. Kirim pengingat H-3 (1x per siklus terbit) sebelum file PDF dihapus dari R2
    const expiringCertificates = await prisma.certificate.findMany({
      where: {
        fileDeletedAt: null,
        fileId: { not: null },
        expiryReminderSentAt: null,
        fileExpiresAt: { gt: referenceDate, lte: reminderCutoff },
      },
      include: {
        internship: {
          select: {
            internProfile: {
              select: {
                user: { select: { id: true, fullName: true, email: true } },
              },
            },
          },
        },
      },
    });

    for (const cert of expiringCertificates) {
      const internUser = cert.internship?.internProfile?.user;
      const expiresAt = cert.fileExpiresAt ?? reminderCutoff;
      const daysLeft = Math.max(
        1,
        Math.ceil((expiresAt.getTime() - referenceDate.getTime()) / DAY_MS),
      );
      try {
        if (internUser?.id) {
          await notificationService
            .send(null, {
              userIds: [internUser.id],
              typeCode: 'CERTIFICATE_EXPIRING_SOON',
              title: 'Pengingat: Unduh PDF Sertifikat Sebelum Terhapus',
              message: `File PDF sertifikat Anda (${cert.certificateNumber ?? '-'}) akan dihapus otomatis dari penyimpanan dalam ${daysLeft} hari (${formatDateId(expiresAt)}). Segera unduh; kode verifikasi QR (${cert.verificationToken ?? '-'}) tetap aktif permanen.`,
            })
            .catch(() => null);
        }

        if (internUser?.email) {
          const html = generateEmailHtml({
            recipientName: internUser.fullName || 'Peserta Magang',
            title: 'Pengingat Unduh Sertifikat Magang (R2 15 Hari)',
            bodyText: `File PDF sertifikat magang Anda akan dihapus otomatis dari penyimpanan Cloudflare R2 dalam ${daysLeft} hari untuk efisiensi kapasitas sistem.`,
            badge: { text: `Sisa ${daysLeft} Hari`, tone: 'warning' },
            details: [
              { label: 'Nomor Sertifikat', value: cert.certificateNumber ?? '-', highlight: true },
              { label: 'Kode Verifikasi QR', value: cert.verificationToken ?? '-' },
              { label: 'Batas Waktu Unduh', value: formatDateId(expiresAt) },
            ],
            buttonText: 'Unduh Sertifikat Sekarang',
            buttonUrl: buildFrontendUrl('/intern/certificate'),
            expiryText: `File PDF tersedia hingga ${formatDateId(expiresAt)} (maksimal 15 hari sejak diterbitkan).`,
            note: 'Setelah batas waktu berakhir, file PDF tidak dapat diunduh langsung, namun verifikasi QR Code tetap valid selamanya.',
          });
          await emailService
            .sendEmail({
              to: internUser.email,
              subject: `[SIMAD PLN] Pengingat Unduh Sertifikat (Sisa ${daysLeft} Hari)`,
              html,
            })
            .catch(() => null);
        }

        await prisma.certificate.update({
          where: { id: cert.id },
          data: { expiryReminderSentAt: referenceDate },
        });
        remindedCount += 1;
      } catch (err) {
        failedCount += 1;
        getLogger().warn(
          { err, certificateId: cert.id },
          '[certificate-retention] Failed sending H-3 reminder',
        );
      }
    }

    // 2. Hapus permanen PDF dari R2 setelah melewati 15 hari, simpan metadata & verifikasi QR
    const expiredCertificates = await prisma.certificate.findMany({
      where: {
        fileDeletedAt: null,
        fileId: { not: null },
        OR: [
          { fileExpiresAt: { lte: referenceDate } },
          { fileExpiresAt: null, generatedAt: { lte: legacyCutoff } },
        ],
      },
      include: {
        file: { select: { id: true, url: true, storageProvider: true } },
        internship: {
          select: {
            internProfile: {
              select: {
                user: { select: { id: true, fullName: true } },
              },
            },
          },
        },
      },
    });

    for (const cert of expiredCertificates) {
      const oldFileId = cert.fileId;
      try {
        // Hapus objek fisik di R2 lebih dahulu (DeleteObjectCommand idempoten)
        if (cert.file?.url && cert.file.storageProvider === 'r2') {
          await deleteFromR2(cert.file.url);
        }

        await prisma.$transaction(async (tx) => {
          await tx.certificate.update({
            where: { id: cert.id },
            data: {
              fileId: null,
              fileDeletedAt: referenceDate,
            },
          });

          if (oldFileId) {
            await tx.file.update({
              where: { id: oldFileId },
              data: { deletedAt: referenceDate },
            });
          }

          if ((tx as { auditLog?: { create?: unknown } }).auditLog?.create) {
            await createAuditLog(tx, {
              userId: null,
              module: 'CERTIFICATE',
              action: 'CERTIFICATE_R2_CLEANUP',
              tableName: 'certificates',
              recordId: cert.id,
              oldData: {
                fileId: oldFileId,
                fileExpiresAt: cert.fileExpiresAt?.toISOString() ?? null,
              },
              newData: { fileId: null, fileDeletedAt: referenceDate.toISOString() },
            });
          }
        });

        const internUserId = cert.internship?.internProfile?.user?.id;
        if (internUserId) {
          await notificationService
            .send(null, {
              userIds: [internUserId],
              typeCode: 'CERTIFICATE_FILE_EXPIRED',
              title: 'File PDF Sertifikat Dihapus (Retensi 15 Hari)',
              message: `File PDF sertifikat (${cert.certificateNumber ?? '-'}) telah dihapus otomatis dari penyimpanan R2 setelah melewati masa simpan 15 hari. Verifikasi QR (${cert.verificationToken ?? '-'}) tetap aktif permanen.`,
            })
            .catch(() => null);
        }

        deletedCount += 1;
      } catch (err) {
        failedCount += 1;
        getLogger().error(
          { err, certificateId: cert.id, fileId: oldFileId },
          '[certificate-retention] Failed purging expired certificate R2 object',
        );
      }
    }

    return { remindedCount, deletedCount, failedCount };
  }
}

export default new CertificateService();
