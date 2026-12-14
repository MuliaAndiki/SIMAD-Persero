import fs from 'node:fs';
import path from 'node:path';
import {
  type CertificateLayoutField,
  DEFAULT_CERTIFICATE_LAYOUT,
  sanitizeLayout,
} from '@/config/certificate.layout';
import { AppError, BadRequestError, NotFoundError } from '@/http/error';
import { buildFrontendUrl, emailService, formatDateId } from '@/services/email.service';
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
import { deleteFromR2 } from '@/utils/r2-utils';
import prisma from '../../prisma/client';

export const CERTIFICATE_RETENTION_DAYS = 15;
const CERTIFICATE_REMINDER_WINDOW_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface CertificateSettings {
  signerName: string;
  signerRole: string;
  templateUrl?: string;
  certificateNumberFormat?: string;
  layout?: CertificateLayoutField[];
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

      const year = new Date().getFullYear();
      let officeCode = 'PST';
      let format = 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}';

      if (officeLocationId) {
        const [office, setting] = await Promise.all([
          tx.officeLocation.findUnique({ where: { id: officeLocationId } }),
          tx.certificateSetting.findUnique({ where: { officeLocationId } }),
        ]);
        if (office?.name) {
          officeCode =
            office.name
              .replace(/[^a-zA-Z]/g, '')
              .slice(0, 3)
              .toUpperCase() || 'PST';
        }
        if (setting?.certificateNumberFormat) format = setting.certificateNumberFormat;
      }

      // 2. Advisory lock per unit kantor dan tahun untuk serialisasi penomoran tanpa collision
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cert_number_${officeCode}_${year}`}))`;

      const prefix = format
        .replace('{OFFICE_CODE}', officeCode)
        .replace('{YEAR}', String(year))
        .replace('{NUM}', '');

      const count = await tx.certificate.count({
        where: {
          certificateNumber: {
            startsWith: prefix,
          },
        },
      });

      const nextNum = count + 1;
      const numStr = String(nextNum).padStart(4, '0');
      const newCertNumber = format
        .replace('{OFFICE_CODE}', officeCode)
        .replace('{YEAR}', String(year))
        .replace('{NUM}', numStr);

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

  // ─── Multi-Office Certificate Settings (QR-only) ──────────────────

  public async getSettingForOffice(officeLocationId?: string | null): Promise<{
    signerName: string;
    signerRole: string;
    stampFile?: { url: string | null } | null;
    templateFile?: { url: string | null } | null;
    certificateNumberFormat: string;
  }> {
    if (officeLocationId) {
      const setting = (await prisma.certificateSetting.findUnique({
        where: { officeLocationId },
        include: {
          stampFile: { select: { id: true, url: true, originalName: true } },
          templateFile: { select: { id: true, url: true, originalName: true } },
          officeLocation: { select: { id: true, name: true, address: true } },
        },
      })) as any;
      if (setting) {
        return {
          signerName: setting.signerName,
          signerRole: setting.signerRole,
          stampFile: setting.stampFile,
          templateFile: setting.templateFile,
          certificateNumberFormat:
            setting.certificateNumberFormat || 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
        };
      }
    }

    const fileSettings = this.getSettings();
    return {
      signerName: fileSettings.signerName,
      signerRole: fileSettings.signerRole,
      stampFile: null,
      templateFile: fileSettings.templateUrl ? { url: fileSettings.templateUrl } : null,
      certificateNumberFormat:
        fileSettings.certificateNumberFormat || 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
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

  /** Layout Builder tersimpan (fallback ke layout default). */
  public getLayout(): CertificateLayoutField[] {
    return sanitizeLayout(this.getSettings().layout) ?? DEFAULT_CERTIFICATE_LAYOUT;
  }

  public saveLayout(input: unknown): CertificateLayoutField[] {
    const layout = sanitizeLayout(input);
    if (!layout) throw new BadRequestError('Format layout sertifikat tidak valid');
    const current = this.getSettings();
    fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify({ ...current, layout }, null, 2), 'utf-8');
    return layout;
  }

  public getSettings(): CertificateSettings {
    try {
      if (fs.existsSync(SETTINGS_FILE_PATH)) {
        const raw = fs.readFileSync(SETTINGS_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as CertificateSettings & { signatureUrl?: unknown };
        return {
          signerName: parsed.signerName || 'NURLANA',
          signerRole: parsed.signerRole || 'Senior Manager Keuangan, Komunikasi & Umum',
          templateUrl: parsed.templateUrl || '',
          certificateNumberFormat:
            parsed.certificateNumberFormat || 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
          layout: parsed.layout,
        };
      }
    } catch (err) {
      console.error('Failed to read certificate settings file:', err);
    }
    return {
      signerName: 'NURLANA',
      signerRole: 'Senior Manager Keuangan, Komunikasi & Umum',
      templateUrl: '',
      certificateNumberFormat: 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
    };
  }

  public saveGeneralSettings(body: UpdateCertificateSettingsBody): CertificateSettings {
    const current = this.getSettings();
    const next: CertificateSettings = {
      ...current,
      signerName: body.signerName !== undefined ? body.signerName.trim() : current.signerName,
      signerRole: body.signerRole !== undefined ? body.signerRole.trim() : current.signerRole,
      templateUrl: body.templateUrl !== undefined ? body.templateUrl : current.templateUrl,
      certificateNumberFormat:
        body.certificateNumberFormat !== undefined
          ? body.certificateNumberFormat.trim() || 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}'
          : current.certificateNumberFormat,
    };
    fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify(next, null, 2), 'utf-8');
    return next;
  }

  public async listOfficeSettings() {
    return prisma.certificateSetting.findMany({
      include: {
        officeLocation: { select: { id: true, name: true, address: true } },
        stampFile: { select: { id: true, url: true, originalName: true } },
        templateFile: { select: { id: true, url: true, originalName: true } },
      },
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
      certificateNumberFormat,
      isActive,
    } = body;

    return prisma.certificateSetting.upsert({
      where: { officeLocationId },
      update: {
        signerName: signerName.trim(),
        signerRole: signerRole.trim(),
        signatureFileId: null,
        stampFileId: stampFileId || null,
        templateFileId: templateFileId || null,
        certificateNumberFormat: certificateNumberFormat || 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
        isActive: isActive ?? true,
      },
      create: {
        officeLocationId,
        signerName: signerName.trim(),
        signerRole: signerRole.trim(),
        signatureFileId: null,
        stampFileId: stampFileId || null,
        templateFileId: templateFileId || null,
        certificateNumberFormat: certificateNumberFormat || 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
        isActive: isActive ?? true,
      },
      include: {
        officeLocation: true,
        stampFile: true,
        templateFile: true,
      },
    });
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
        internProfile: { select: { userId: true } },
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

    if (internship.internProfile?.userId) {
      await notificationService
        .send(hrAdminUserId, {
          userIds: [internship.internProfile.userId],
          typeCode: 'CERTIFICATE_APPROVED',
          title: 'Sertifikat Disetujui & Diterbitkan',
          message: `Sertifikat magang Anda telah diterbitkan dengan kode verifikasi ${generated.verificationToken}. Unduh PDF sebelum masa simpan 15 hari berakhir.`,
        })
        .catch(() => null);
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

    if (!cert) {
      cert = await prisma.certificate.create({
        data: {
          internshipId: certificateIdOrInternshipId,
          approvalStatus: CertificateApprovalStatus.REJECTED,
          approvedById: hrAdminUserId,
          approvedAt: new Date(),
          rejectionReason: reason.trim(),
        },
      });
    } else {
      cert = await prisma.certificate.update({
        where: { id: cert.id },
        data: {
          approvalStatus: CertificateApprovalStatus.REJECTED,
          approvedById: hrAdminUserId,
          approvedAt: new Date(),
          rejectionReason: reason.trim(),
        },
      });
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

    const internUserId = cert.internship?.internProfile?.user?.id;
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

    // Generate PDF QR-only menggunakan setting kantor terkait (di luar transaksi DB)
    const pdfBuffer = await generateCertificatePdf({
      certificateNumber,
      internName,
      studentNumber,
      institutionName,
      departmentName,
      startDate: this.formatDate(internship.actualStartDate ?? null),
      endDate: this.formatDate(internship.actualEndDate ?? null),
      verificationToken,
      verificationUrl,
      cityName,
      unitName,
      signerName: officeSetting.signerName,
      signerRole: officeSetting.signerRole,
      templateUrl: officeSetting.templateFile?.url ?? undefined,
      layout: this.getLayout(),
      gradeLabel,
    });

    const previousFileId = internship.certificate?.fileId ?? null;
    const fileName = `certificate-${certificateNumber.replace(/[\/\\]/g, '-')}.pdf`;
    const file = await this.createPdfFile(userId, fileName, pdfBuffer);
    const now = new Date();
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
