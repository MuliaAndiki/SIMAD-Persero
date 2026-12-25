import {
  DEFAULT_ID_CARD_BACK_LAYOUT,
  DEFAULT_ID_CARD_FRONT_LAYOUT,
  type IdCardLayoutField,
  sanitizeIdCardLayout,
} from '@/config/id-card.layout';
import { BadRequestError, ForbiddenError, NotFoundError } from '@/http/error';
import FileService from '@/services/file.service';
import { isIotDeviceOnline } from '@/services/iot-device.service';
import type { AuthUser } from '@/types/auth.types';
import type {
  IdCardDispositionMode,
  IdCardPrintLayoutMode,
  IdCardSettingResponse,
  InternIdCardProfileData,
  InternRfidConnectionInfo,
  MyIdCardResponse,
  SaveIdCardLayoutBody,
  UpsertIdCardSettingBody,
} from '@/types/id-card.types';
import { InternshipStatus } from '@/types/internship.types';
import { IotAttendanceAction, IotProvisioningStatus, RfidCardStatus } from '@/types/iot.types';
import { createAuditLog } from '@/utils/audit.util';
import { generateIdCardPdf } from '@/utils/id-card-pdf.util';
import { Prisma } from '@prisma/client';
import prisma from '../../prisma/client';

export const ELIGIBLE_ID_CARD_STATUSES: ReadonlySet<string> = new Set([
  InternshipStatus.PENDING,
  InternshipStatus.ACTIVE,
  InternshipStatus.COMPLETED,
  InternshipStatus.CERTIFICATE_GENERATED,
]);

const ID_CARD_SETTING_INCLUDE = {
  officeLocation: { select: { id: true, name: true, address: true } },
  frontTemplateFile: { select: { id: true, url: true, originalName: true } },
  backTemplateFile: { select: { id: true, url: true, originalName: true } },
} as const;

const INTERNSHIP_ID_CARD_INCLUDE = {
  department: { select: { id: true, code: true, name: true } },
  officeLocation: { select: { id: true, name: true, address: true } },
  supervisorAssignments: {
    where: { isActive: true },
    select: { supervisorId: true },
  },
  internProfile: {
    select: {
      id: true,
      studentNumber: true,
      institution: { select: { id: true, name: true, shortName: true, logo: true } },
      major: { select: { id: true, name: true } },
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          avatarFile: { select: { id: true, url: true } },
        },
      },
    },
  },
} as const;

function formatDateIdShort(date: Date | null | undefined): string {
  if (!date) return '-';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function formatPeriodText(start?: Date | null, end?: Date | null): string {
  if (!start && !end) return '-';
  return `${formatDateIdShort(start)} - ${formatDateIdShort(end)}`;
}

function sanitizeFileSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

class IdCardService {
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

  private serializeSetting(
    record: {
      id: string;
      officeLocationId: string | null;
      frontTemplateFileId: string | null;
      backTemplateFileId: string | null;
      frontLayout: unknown;
      backLayout: unknown;
      isActive: boolean;
      updatedAt: Date | null;
      officeLocation: { id: string; name: string | null; address: string | null } | null;
      frontTemplateFile: { id: string; url: string | null; originalName: string | null } | null;
      backTemplateFile: { id: string; url: string | null; originalName: string | null } | null;
    } | null,
    officeLocationId: string | null = null,
    fallback?: {
      officeLocation?: { id: string; name: string | null; address: string | null } | null;
      frontTemplateFile?: { id: string; url: string | null; originalName: string | null } | null;
      backTemplateFile?: { id: string; url: string | null; originalName: string | null } | null;
      frontLayout?: IdCardLayoutField[];
      backLayout?: IdCardLayoutField[];
    },
  ): IdCardSettingResponse {
    const ownFrontLayout = sanitizeIdCardLayout(record?.frontLayout);
    const ownBackLayout = sanitizeIdCardLayout(record?.backLayout, { allowEmpty: true });
    const frontLayout = ownFrontLayout ?? fallback?.frontLayout ?? DEFAULT_ID_CARD_FRONT_LAYOUT;
    const backLayout = ownBackLayout ?? fallback?.backLayout ?? DEFAULT_ID_CARD_BACK_LAYOUT;

    const ownFrontFile = record?.frontTemplateFile ?? null;
    const ownBackFile = record?.backTemplateFile ?? null;
    const effectiveFrontFile = ownFrontFile ?? fallback?.frontTemplateFile ?? null;
    const effectiveBackFile = ownBackFile ?? fallback?.backTemplateFile ?? null;
    const isScopedOffice = Boolean(record?.officeLocationId ?? officeLocationId);

    return {
      id: record?.id ?? null,
      officeLocationId: record?.officeLocationId ?? officeLocationId ?? null,
      officeLocation: record?.officeLocation ?? fallback?.officeLocation ?? null,
      frontTemplateFileId: record?.frontTemplateFileId ?? null,
      backTemplateFileId: record?.backTemplateFileId ?? null,
      frontTemplateUrl: effectiveFrontFile?.url ?? null,
      backTemplateUrl: effectiveBackFile?.url ?? null,
      frontTemplateFile: effectiveFrontFile,
      backTemplateFile: effectiveBackFile,
      isFrontTemplateInherited: Boolean(isScopedOffice && !ownFrontFile && effectiveFrontFile?.url),
      isBackTemplateInherited: Boolean(isScopedOffice && !ownBackFile && effectiveBackFile?.url),
      frontLayout,
      backLayout,
      isLayoutInherited: Boolean(isScopedOffice && !ownFrontLayout && !ownBackLayout),
      isActive: record?.isActive ?? true,
      updatedAt: record?.updatedAt ?? null,
    };
  }

  /**
   * Mengambil pengaturan efektif ID Card (override kantor aktif -> default global -> default sistem).
   */
  public async getEffectiveSetting(officeLocationId?: string | null): Promise<{
    frontTemplateUrl: string | null;
    backTemplateUrl: string | null;
    frontLayout: IdCardLayoutField[];
    backLayout: IdCardLayoutField[];
  }> {
    const [officeRecord, globalRecord] = await Promise.all([
      officeLocationId
        ? prisma.idCardSetting.findUnique({
            where: { officeLocationId },
            include: ID_CARD_SETTING_INCLUDE,
          })
        : Promise.resolve(null),
      prisma.idCardSetting.findFirst({
        where: { officeLocationId: null },
        include: ID_CARD_SETTING_INCLUDE,
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const activeOffice = officeRecord && officeRecord.isActive !== false ? officeRecord : null;

    const globalFront =
      sanitizeIdCardLayout(globalRecord?.frontLayout) ?? DEFAULT_ID_CARD_FRONT_LAYOUT;
    const globalBack =
      sanitizeIdCardLayout(globalRecord?.backLayout, { allowEmpty: true }) ??
      DEFAULT_ID_CARD_BACK_LAYOUT;

    const frontLayout = sanitizeIdCardLayout(activeOffice?.frontLayout) ?? globalFront;
    const backLayout =
      sanitizeIdCardLayout(activeOffice?.backLayout, { allowEmpty: true }) ?? globalBack;

    return {
      frontTemplateUrl:
        activeOffice?.frontTemplateFile?.url ?? globalRecord?.frontTemplateFile?.url ?? null,
      backTemplateUrl:
        activeOffice?.backTemplateFile?.url ?? globalRecord?.backTemplateFile?.url ?? null,
      frontLayout,
      backLayout,
    };
  }

  /**
   * Mengambil pengaturan untuk tampilan HR Admin (berdasarkan ruang lingkup global atau kantor tertentu).
   */
  public async getSettingForScope(
    officeLocationId?: string | null,
  ): Promise<IdCardSettingResponse> {
    const normalizedOfficeId = officeLocationId?.trim() || null;

    const [scopeRecord, globalRecord, officeMeta] = await Promise.all([
      normalizedOfficeId
        ? prisma.idCardSetting.findUnique({
            where: { officeLocationId: normalizedOfficeId },
            include: ID_CARD_SETTING_INCLUDE,
          })
        : Promise.resolve(null),
      prisma.idCardSetting.findFirst({
        where: { officeLocationId: null },
        include: ID_CARD_SETTING_INCLUDE,
        orderBy: { updatedAt: 'desc' },
      }),
      normalizedOfficeId
        ? prisma.officeLocation.findUnique({
            where: { id: normalizedOfficeId },
            select: { id: true, name: true, address: true },
          })
        : Promise.resolve(null),
    ]);

    if (!normalizedOfficeId) {
      return this.serializeSetting(globalRecord, null);
    }

    const globalFallback = {
      officeLocation: officeMeta,
      frontTemplateFile: globalRecord?.frontTemplateFile ?? null,
      backTemplateFile: globalRecord?.backTemplateFile ?? null,
      frontLayout: sanitizeIdCardLayout(globalRecord?.frontLayout) ?? DEFAULT_ID_CARD_FRONT_LAYOUT,
      backLayout:
        sanitizeIdCardLayout(globalRecord?.backLayout, { allowEmpty: true }) ??
        DEFAULT_ID_CARD_BACK_LAYOUT,
    };

    const effectiveScope = scopeRecord && scopeRecord.isActive !== false ? scopeRecord : null;
    return this.serializeSetting(effectiveScope, normalizedOfficeId, globalFallback);
  }

  public async listSettings(): Promise<IdCardSettingResponse[]> {
    const records = await prisma.idCardSetting.findMany({
      include: ID_CARD_SETTING_INCLUDE,
      orderBy: [{ officeLocationId: 'asc' }, { updatedAt: 'desc' }],
    });
    return records.map((r) => this.serializeSetting(r, r.officeLocationId));
  }

  public async upsertSetting(
    actorId: string,
    body: UpsertIdCardSettingBody,
  ): Promise<IdCardSettingResponse> {
    const officeLocationId = body.officeLocationId?.trim() || null;

    if (officeLocationId) {
      const office = await prisma.officeLocation.findUnique({
        where: { id: officeLocationId },
        select: { id: true },
      });
      if (!office) {
        throw new NotFoundError('Lokasi kantor tidak ditemukan');
      }
    }

    await Promise.all([
      this.validateActiveFileId(body.frontTemplateFileId, 'File template sisi depan ID Card'),
      this.validateActiveFileId(body.backTemplateFileId, 'File template sisi belakang ID Card'),
    ]);

    const frontLayout =
      body.frontLayout !== undefined ? sanitizeIdCardLayout(body.frontLayout) : undefined;
    if (body.frontLayout !== undefined && !frontLayout) {
      throw new BadRequestError('Format layout sisi depan ID Card tidak valid');
    }

    const backLayout =
      body.backLayout !== undefined
        ? sanitizeIdCardLayout(body.backLayout, { allowEmpty: true })
        : undefined;
    if (body.backLayout !== undefined && !backLayout) {
      throw new BadRequestError('Format layout sisi belakang ID Card tidak valid');
    }

    let previousFrontFileId: string | null = null;
    let previousBackFileId: string | null = null;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = officeLocationId
        ? await tx.idCardSetting.findUnique({ where: { officeLocationId } })
        : await tx.idCardSetting.findFirst({
            where: { officeLocationId: null },
            orderBy: { updatedAt: 'desc' },
          });

      previousFrontFileId = existing?.frontTemplateFileId ?? null;
      previousBackFileId = existing?.backTemplateFileId ?? null;

      const dataPayload = {
        ...(body.frontTemplateFileId !== undefined && {
          frontTemplateFileId: body.frontTemplateFileId || null,
        }),
        ...(body.backTemplateFileId !== undefined && {
          backTemplateFileId: body.backTemplateFileId || null,
        }),
        ...(frontLayout !== undefined && {
          frontLayout: frontLayout as unknown as Prisma.InputJsonValue,
        }),
        ...(backLayout !== undefined && {
          backLayout: backLayout as unknown as Prisma.InputJsonValue,
        }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
      };

      const saved = existing
        ? await tx.idCardSetting.update({
            where: { id: existing.id },
            data: dataPayload,
            include: ID_CARD_SETTING_INCLUDE,
          })
        : await tx.idCardSetting.create({
            data: {
              officeLocationId,
              frontTemplateFileId: body.frontTemplateFileId || null,
              backTemplateFileId: body.backTemplateFileId || null,
              // Simpan NULL (Prisma.DbNull) bila layout tidak dikirim agar override template kantor tetap mewarisi layout Global
              frontLayout:
                frontLayout !== undefined
                  ? (frontLayout as unknown as Prisma.InputJsonValue)
                  : Prisma.DbNull,
              backLayout:
                backLayout !== undefined
                  ? (backLayout as unknown as Prisma.InputJsonValue)
                  : Prisma.DbNull,
              isActive: body.isActive ?? true,
            },
            include: ID_CARD_SETTING_INCLUDE,
          });

      await createAuditLog(tx, {
        userId: actorId,
        module: 'ID_CARD',
        action: existing ? 'ID_CARD_SETTING_UPDATE' : 'ID_CARD_SETTING_CREATE',
        tableName: 'id_card_settings',
        recordId: saved.id,
        oldData: existing
          ? {
              officeLocationId: existing.officeLocationId,
              frontTemplateFileId: existing.frontTemplateFileId,
              backTemplateFileId: existing.backTemplateFileId,
            }
          : null,
        newData: {
          officeLocationId: saved.officeLocationId,
          frontTemplateFileId: saved.frontTemplateFileId,
          backTemplateFileId: saved.backTemplateFileId,
        },
      });

      return saved;
    });

    if (previousFrontFileId && previousFrontFileId !== updated.frontTemplateFileId) {
      await FileService.removeIfUnreferenced(previousFrontFileId).catch(() => null);
    }
    if (previousBackFileId && previousBackFileId !== updated.backTemplateFileId) {
      await FileService.removeIfUnreferenced(previousBackFileId).catch(() => null);
    }

    return this.getSettingForScope(officeLocationId);
  }

  public async saveLayout(
    actorId: string,
    body: SaveIdCardLayoutBody,
  ): Promise<{ frontLayout: IdCardLayoutField[]; backLayout: IdCardLayoutField[] }> {
    const saved = await this.upsertSetting(actorId, {
      officeLocationId: body.officeLocationId ?? null,
      frontLayout: body.frontLayout,
      backLayout: body.backLayout,
    });
    return {
      frontLayout: saved.frontLayout,
      backLayout: saved.backLayout,
    };
  }

  private buildProfileData(internship: any): InternIdCardProfileData {
    const profile = internship.internProfile;
    const user = profile?.user;
    return {
      internshipId: internship.id,
      internshipStatus: internship.status ?? 'PENDING',
      fullName: user?.fullName?.trim() || 'Peserta Magang',
      email: user?.email ?? '',
      studentNumber: profile?.studentNumber?.trim() || '',
      photoUrl: user?.avatarFile?.url ?? null,
      institutionName: profile?.institution?.name?.trim() || '',
      institutionShortName: profile?.institution?.shortName?.trim() || null,
      institutionLogoUrl: profile?.institution?.logo?.trim() || null,
      majorName: profile?.major?.name?.trim() || '',
      departmentName: internship.department?.name?.trim() || '',
      officeLocationId: internship.officeLocationId ?? null,
      officeName: internship.officeLocation?.name?.trim() || 'PT PLN (Persero) UID Aceh',
      startDate: internship.actualStartDate ?? null,
      endDate: internship.actualEndDate ?? null,
      periodText: formatPeriodText(internship.actualStartDate, internship.actualEndDate),
    };
  }

  private async findUserPreviewBundle(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarFile: { select: { id: true, url: true } },
        internProfile: {
          select: {
            id: true,
            studentNumber: true,
            institution: { select: { id: true, name: true, shortName: true, logo: true } },
            major: { select: { id: true, name: true } },
            applications: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                status: true,
                officeLocationId: true,
                requestedStartDate: true,
                requestedEndDate: true,
                officeLocation: { select: { id: true, name: true } },
              },
            },
            internships: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: INTERNSHIP_ID_CARD_INCLUDE,
            },
          },
        },
      },
    });
    return user;
  }

  private buildCandidateProfileData(user: {
    fullName: string;
    email: string;
    avatarFile: { id: string; url: string | null } | null;
    internProfile: {
      studentNumber: string;
      institution: { name: string | null; shortName: string | null; logo: string | null } | null;
      major: { name: string | null } | null;
      applications: Array<{
        status: string | null;
        officeLocationId: string | null;
        requestedStartDate: Date | null;
        requestedEndDate: Date | null;
        officeLocation: { id: string; name: string | null } | null;
      }>;
    } | null;
  }): InternIdCardProfileData {
    const internProfile = user.internProfile;
    const latestApp = internProfile?.applications?.[0] ?? null;
    return {
      internshipId: null,
      internshipStatus: null,
      fullName: user.fullName?.trim() || 'Calon Peserta Magang',
      email: user.email ?? '',
      studentNumber: internProfile?.studentNumber?.trim() || '',
      photoUrl: user.avatarFile?.url ?? null,
      institutionName: internProfile?.institution?.name?.trim() || '',
      institutionShortName: internProfile?.institution?.shortName?.trim() || null,
      institutionLogoUrl: internProfile?.institution?.logo?.trim() || null,
      majorName: internProfile?.major?.name?.trim() || '',
      departmentName: '',
      officeLocationId: latestApp?.officeLocationId ?? null,
      officeName: latestApp?.officeLocation?.name?.trim() || 'PT PLN (Persero) UID Aceh',
      startDate: latestApp?.requestedStartDate ?? null,
      endDate: latestApp?.requestedEndDate ?? null,
      periodText: formatPeriodText(latestApp?.requestedStartDate, latestApp?.requestedEndDate),
    };
  }

  /**
   * Memuat status koneksi kartu RFID peserta, kesiapan reader lobi kantor penempatan,
   * serta aktivitas tap kartu terakhir secara paralel.
   */
  private async resolveInternRfidConnection(
    internProfileId: string,
    internshipId: string,
    officeLocationId: string | null | undefined,
  ): Promise<InternRfidConnectionInfo> {
    const [cards, devices, lastTapRow] = await Promise.all([
      prisma.rfidCard.findMany({
        where: { internProfileId, deletedAt: null },
        orderBy: [{ createdAt: 'desc' }],
        take: 5,
        select: {
          id: true,
          uid: true,
          label: true,
          status: true,
          issuedAt: true,
          revokedAt: true,
          revokeReason: true,
        },
      }),
      officeLocationId
        ? prisma.iotDevice.findMany({
            where: {
              officeLocationId,
              deletedAt: null,
              isActive: true,
              provisioningStatus: {
                in: [IotProvisioningStatus.CLAIMED, IotProvisioningStatus.ACTIVE],
              },
            },
            orderBy: [{ name: 'asc' }],
            select: {
              id: true,
              name: true,
              mode: true,
              provisioningStatus: true,
              isActive: true,
              lastSeenAt: true,
            },
          })
        : Promise.resolve([]),
      prisma.iotAttendanceLog.findFirst({
        where: {
          internshipId,
          action: { in: [IotAttendanceAction.CHECK_IN, IotAttendanceAction.CHECK_OUT] },
        },
        orderBy: [{ createdAt: 'desc' }],
        select: {
          id: true,
          action: true,
          result: true,
          reasonCode: true,
          createdAt: true,
          device: { select: { name: true } },
        },
      }),
    ]);

    const selectedCard = cards.find((c) => c.status === RfidCardStatus.ACTIVE) ?? cards[0] ?? null;

    const readers = devices.map((d) => ({
      id: d.id,
      name: d.name,
      isOnline: isIotDeviceOnline(d),
      mode: d.mode,
      lastSeenAt: d.lastSeenAt ?? null,
    }));

    return {
      isBound: Boolean(selectedCard && selectedCard.status === RfidCardStatus.ACTIVE),
      card: selectedCard
        ? {
            id: selectedCard.id,
            uid: selectedCard.uid,
            label: selectedCard.label ?? null,
            status: selectedCard.status,
            issuedAt: selectedCard.issuedAt ?? null,
            revokedAt: selectedCard.revokedAt ?? null,
            revokeReason: selectedCard.revokeReason ?? null,
          }
        : null,
      readersTotal: readers.length,
      readersOnline: readers.filter((r) => r.isOnline).length,
      readers,
      lastTap: lastTapRow
        ? {
            id: lastTapRow.id,
            action: lastTapRow.action,
            result: lastTapRow.result,
            reasonCode: lastTapRow.reasonCode ?? null,
            deviceName: lastTapRow.device?.name ?? null,
            tappedAt: lastTapRow.createdAt,
          }
        : null,
    };
  }

  /**
   * Data ID Card milik peserta maupun calon peserta magang yang sedang login.
   * Calon peserta tetap menerima data profil + layout aktif untuk pratinjau langsung,
   * sedangkan `canDownload` hanya bernilai true setelah pengajuan disetujui HR & profil lengkap.
   */
  public async getMyIdCard(
    userId: string,
    options: { includeRfid?: boolean } = {},
  ): Promise<MyIdCardResponse> {
    const includeRfid = options.includeRfid ?? true;
    const user = await this.findUserPreviewBundle(userId);
    const internship = user?.internProfile?.internships?.[0] ?? null;
    const latestApplication = user?.internProfile?.applications?.[0] ?? null;
    const targetOfficeId =
      internship?.officeLocationId ?? latestApplication?.officeLocationId ?? null;
    const setting = await this.getEffectiveSetting(targetOfficeId);

    if (!user) {
      return {
        eligible: false,
        canDownload: false,
        reason: 'Data akun tidak ditemukan.',
        missingFields: [],
        hasPhoto: false,
        hasInstitutionLogo: false,
        internshipStatus: null,
        applicationStatus: null,
        profile: null,
        setting,
        rfidConnection: null,
      };
    }

    const profile = internship
      ? this.buildProfileData(internship)
      : this.buildCandidateProfileData(user);

    const status = internship?.status ?? null;
    const applicationStatus = latestApplication?.status ?? null;
    const eligible = Boolean(status && ELIGIBLE_ID_CARD_STATUSES.has(status));

    const rfidConnection =
      includeRfid && eligible && user.internProfile?.id && internship?.id
        ? await this.resolveInternRfidConnection(
            user.internProfile.id,
            internship.id,
            internship.officeLocationId,
          )
        : null;

    const missingFields: Array<'photo' | 'studentNumber' | 'institutionLogo'> = [];
    if (!profile.photoUrl) missingFields.push('photo');
    if (!profile.studentNumber) missingFields.push('studentNumber');
    if (!profile.institutionLogoUrl) missingFields.push('institutionLogo');

    const hasPhoto = Boolean(profile.photoUrl);
    const hasInstitutionLogo = Boolean(profile.institutionLogoUrl);
    const canDownload = eligible && hasPhoto && Boolean(profile.studentNumber);

    let reason: string | undefined;
    if (!internship) {
      if (
        applicationStatus === 'SUBMITTED' ||
        applicationStatus === 'UNDER_REVIEW' ||
        applicationStatus === 'RESUBMITTED'
      ) {
        reason =
          'Pengajuan magang Anda sedang ditinjau oleh HR Admin. Anda dapat memeriksa pratinjau ID Card terlebih dahulu; unduhan PDF otomatis aktif setelah pengajuan disetujui.';
      } else if (applicationStatus === 'REJECTED') {
        reason =
          'Pengajuan terakhir Anda belum disetujui. Perbarui pengajuan magang Anda untuk mengaktifkan unduhan ID Card resmi.';
      } else {
        reason =
          'Anda sedang melihat pratinjau calon peserta. Lengkapi profil dan kirim pengajuan magang; unduhan PDF aktif setelah pengajuan disetujui oleh HR Admin.';
      }
    } else if (!eligible) {
      reason =
        status === InternshipStatus.ARCHIVED
          ? 'Akun magang Anda sudah berstatus arsip alumni sehingga cetak ID Card tidak lagi tersedia.'
          : 'Status magang Anda belum memenuhi syarat untuk mengunduh ID Card.';
    } else if (!hasPhoto) {
      reason =
        'Unggah foto profil Anda terlebih dahulu di halaman Profil agar ID Card siap diunduh.';
    } else if (!profile.studentNumber) {
      reason = 'Lengkapi NPM / NIM di halaman Profil Magang sebelum mengunduh ID Card.';
    }

    return {
      eligible,
      canDownload,
      reason,
      missingFields,
      hasPhoto,
      hasInstitutionLogo,
      internshipStatus: status,
      applicationStatus,
      profile,
      setting,
      rfidConnection,
    };
  }

  /**
   * Generate & stream PDF ID Card milik peserta magang yang sedang login.
   */
  public async downloadMyIdCard(
    userId: string,
    printMode: IdCardPrintLayoutMode = 'card',
    disposition: IdCardDispositionMode = 'attachment',
  ): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
    const info = await this.getMyIdCard(userId, { includeRfid: false });
    if (!info.eligible || !info.profile) {
      throw new ForbiddenError(
        info.reason || 'Anda belum memiliki status magang yang disetujui untuk mengunduh ID Card.',
      );
    }
    if (!info.hasPhoto) {
      throw new BadRequestError(
        'Foto profil belum tersedia. Silakan unggah foto profil di menu Profil terlebih dahulu.',
      );
    }
    if (!info.profile.studentNumber) {
      throw new BadRequestError(
        'NPM / NIM belum terisi di profil magang Anda. Silakan lengkapi profil terlebih dahulu.',
      );
    }

    const buffer = await generateIdCardPdf({
      fullName: info.profile.fullName,
      studentNumber: info.profile.studentNumber,
      photoUrl: info.profile.photoUrl,
      institutionLogoUrl: info.profile.institutionLogoUrl,
      institutionName: info.profile.institutionName,
      departmentName: info.profile.departmentName,
      officeName: info.profile.officeName,
      periodText: info.profile.periodText,
      frontTemplateUrl: info.setting.frontTemplateUrl,
      backTemplateUrl: info.setting.backTemplateUrl,
      frontLayout: info.setting.frontLayout,
      backLayout: info.setting.backLayout,
      printMode,
    });

    await prisma.auditLog
      .create({
        data: {
          userId,
          module: 'ID_CARD',
          action: disposition === 'inline' ? 'ID_CARD_PREVIEW' : 'ID_CARD_DOWNLOAD',
          tableName: 'internships',
          recordId: info.profile.internshipId,
          newData: { printMode, disposition },
        },
      })
      .catch(() => null);

    const nimSeg = sanitizeFileSegment(info.profile.studentNumber, 'PESERTA');
    const nameSeg = sanitizeFileSegment(info.profile.fullName, 'MAGANG');
    const suffix = printMode === 'a4' ? '-A4' : '';
    return {
      buffer,
      fileName: `ID-Card-${nimSeg}-${nameSeg}${suffix}.pdf`,
      contentType: 'application/pdf',
    };
  }

  /**
   * Unduh PDF ID Card peserta tertentu oleh HR Admin atau Supervisor pembimbingnya.
   */
  public async downloadInternIdCard(
    internshipId: string,
    actor: AuthUser,
    printMode: IdCardPrintLayoutMode = 'card',
    disposition: IdCardDispositionMode = 'attachment',
  ): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: INTERNSHIP_ID_CARD_INCLUDE,
    });
    if (!internship) {
      throw new NotFoundError('Data magang peserta tidak ditemukan');
    }

    const roles = actor.roles.map((r) => r.toLowerCase());
    const isHrAdmin = roles.includes('hr_admin');
    if (!isHrAdmin) {
      const isAssignedSupervisor = internship.supervisorAssignments.some(
        (s) => s.supervisorId === actor.id,
      );
      if (!isAssignedSupervisor) {
        throw new ForbiddenError('Anda tidak memiliki akses untuk mencetak ID Card peserta ini');
      }
    }

    const profile = this.buildProfileData(internship);
    const setting = await this.getEffectiveSetting(internship.officeLocationId);

    const buffer = await generateIdCardPdf({
      fullName: profile.fullName,
      studentNumber: profile.studentNumber,
      photoUrl: profile.photoUrl,
      institutionLogoUrl: profile.institutionLogoUrl,
      institutionName: profile.institutionName,
      departmentName: profile.departmentName,
      officeName: profile.officeName,
      periodText: profile.periodText,
      frontTemplateUrl: setting.frontTemplateUrl,
      backTemplateUrl: setting.backTemplateUrl,
      frontLayout: setting.frontLayout,
      backLayout: setting.backLayout,
      printMode,
    });

    await prisma.auditLog
      .create({
        data: {
          userId: actor.id,
          module: 'ID_CARD',
          action: disposition === 'inline' ? 'ID_CARD_ADMIN_PREVIEW' : 'ID_CARD_ADMIN_DOWNLOAD',
          tableName: 'internships',
          recordId: internship.id,
          newData: { printMode, disposition },
        },
      })
      .catch(() => null);

    const nimSeg = sanitizeFileSegment(profile.studentNumber, 'PESERTA');
    const nameSeg = sanitizeFileSegment(profile.fullName, 'MAGANG');
    const suffix = printMode === 'a4' ? '-A4' : '';
    return {
      buffer,
      fileName: `ID-Card-${nimSeg}-${nameSeg}${suffix}.pdf`,
      contentType: 'application/pdf',
    };
  }
}

export default new IdCardService();
