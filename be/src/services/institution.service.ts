import { AppError } from '@/http/error';
import { sendInstitutionActionEmail } from '@/services/email.service';
import notificationService from '@/services/notification.service';
import type { InstitutionQuery } from '@/types/institution.types';
import {
  MASTER_DATA_STATUS,
  MAX_PENDING_INSTITUTIONS_PER_USER,
  type MasterDataViewer,
  buildMasterDataVisibilityWhere,
  cleanupUnusedMasterAsset,
  normalizeMasterDataName,
  normalizeMasterImageUrl,
  notifyHrAdminsMasterDataProposed,
  notifyMasterDataCurated,
  recordMasterDataAudit,
  viewerHasRole,
} from '@/utils/master-data.util';
import prisma from '../../prisma/client';

const INSTITUTION_INCLUDE = {
  educationLevel: {
    select: { id: true, code: true, name: true },
  },
  proposedByUser: {
    select: { id: true, fullName: true, email: true },
  },
  _count: {
    select: { internProfiles: true },
  },
} as const;

export interface InstitutionWriteInput {
  name?: string;
  shortName?: string;
  educationLevelId?: string;
  province?: string;
  city?: string;
  logo?: string;
}

/**
 * Service layer modul Institution.
 * Mendukung master terkurasi (`VERIFIED`), usulan peserta (`PENDING`),
 * serta verifikasi & penggabungan duplikat (`merge`) oleh HR Admin.
 */
class InstitutionService {
  private normalizeLogo(logo?: string | null): string | null | undefined {
    return normalizeMasterImageUrl(logo, 'logo institusi', (message) => new AppError(422, message));
  }

  private async cleanupUnusedLogo(logoUrl: string | null | undefined, excludeId: string) {
    await cleanupUnusedMasterAsset(logoUrl, 'univImage/', () =>
      prisma.institution.count({
        where: { logo: logoUrl, id: { not: excludeId } },
      }),
    );
  }

  // GET /institutions
  public async list(query: InstitutionQuery, viewer?: MasterDataViewer) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;
    const isCurator = viewerHasRole(viewer, ['hr_admin']);

    const andConditions: Array<Record<string, unknown>> = [
      buildMasterDataVisibilityWhere({
        viewer,
        isCurator,
        requestedStatus: query.verificationStatus,
      }),
    ];

    if (query.keyword?.trim()) {
      const kw = query.keyword.trim();
      andConditions.push({
        OR: [
          { name: { contains: kw, mode: 'insensitive' } },
          { shortName: { contains: kw, mode: 'insensitive' } },
          { province: { contains: kw, mode: 'insensitive' } },
          { city: { contains: kw, mode: 'insensitive' } },
        ],
      });
    }

    if (query.educationLevelId) {
      andConditions.push({ educationLevelId: query.educationLevelId });
    }

    if (query.province?.trim()) {
      andConditions.push({
        province: { contains: query.province.trim(), mode: 'insensitive' },
      });
    }

    if (query.city?.trim()) {
      andConditions.push({
        city: { contains: query.city.trim(), mode: 'insensitive' },
      });
    }

    const where = andConditions.length === 1 ? andConditions[0] : { AND: andConditions };
    const orderBy =
      isCurator && query.verificationStatus === MASTER_DATA_STATUS.PENDING
        ? [{ createdAt: 'desc' as const }, { name: 'asc' as const }]
        : [{ name: 'asc' as const }];

    const [data, total] = await prisma.$transaction([
      prisma.institution.findMany({
        where,
        include: INSTITUTION_INCLUDE,
        orderBy,
        skip,
        take: limit,
      }),
      prisma.institution.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // GET /institutions/education-levels
  public async getEducationLevels() {
    return prisma.educationLevel.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // GET /institutions/:institutionId
  public async getById(id: string, viewer?: MasterDataViewer) {
    const institution = await prisma.institution.findUnique({
      where: { id },
      include: INSTITUTION_INCLUDE,
    });
    if (!institution) {
      throw new AppError(404, 'Institusi tidak ditemukan');
    }

    const isCurator = viewerHasRole(viewer, ['hr_admin']);
    if (
      viewer &&
      !isCurator &&
      institution.verificationStatus !== MASTER_DATA_STATUS.VERIFIED &&
      institution.proposedByUserId !== viewer.userId
    ) {
      throw new AppError(404, 'Institusi tidak ditemukan');
    }

    return institution;
  }

  // POST /institutions (HR_ADMIN)
  public async create(
    data: Required<Pick<InstitutionWriteInput, 'name'>> & InstitutionWriteInput,
    adminUserId?: string,
  ) {
    const normalizedName = normalizeMasterDataName(data.name);
    if (normalizedName.length < 2) {
      throw new AppError(422, 'Nama institusi minimal 2 karakter');
    }

    const duplicate = await prisma.institution.findFirst({
      where: {
        verificationStatus: MASTER_DATA_STATUS.VERIFIED,
        name: { equals: normalizedName, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError(409, 'Institusi dengan nama tersebut sudah terdaftar');
    }

    const normalizedLogo = this.normalizeLogo(data.logo);

    const created = await prisma.institution.create({
      data: {
        name: normalizedName,
        shortName: data.shortName ? normalizeMasterDataName(data.shortName) : null,
        educationLevelId: data.educationLevelId || null,
        province: data.province?.trim() || null,
        city: data.city?.trim() || null,
        logo: normalizedLogo ?? null,
        verificationStatus: MASTER_DATA_STATUS.VERIFIED,
        verifiedByUserId: adminUserId ?? null,
        verifiedAt: new Date(),
      },
      include: INSTITUTION_INCLUDE,
    });

    await recordMasterDataAudit({
      userId: adminUserId,
      module: 'INSTITUTION',
      action: 'CREATE_INSTITUTION',
      tableName: 'institutions',
      recordId: created.id,
      newData: created,
    });

    return created;
  }

  // POST /institutions/propose (INTERN)
  public async propose(
    userId: string,
    data: {
      name: string;
      shortName?: string;
      educationLevelId: string;
      province?: string;
      city?: string;
      logo?: string;
    },
  ) {
    if (typeof prisma.user?.findUnique === 'function') {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { archivedAt: true, fullName: true },
      });
      if (user?.archivedAt) {
        throw new AppError(
          403,
          'Akun Anda berada dalam Mode Arsip Alumni dan tidak dapat mengusulkan institusi baru.',
        );
      }
    }

    const normalizedName = normalizeMasterDataName(data.name);
    const normalizedShortName = data.shortName ? normalizeMasterDataName(data.shortName) : null;

    if (normalizedName.length < 3) {
      throw new AppError(422, 'Nama lengkap institusi minimal 3 karakter');
    }

    const educationLevel = await prisma.educationLevel.findUnique({
      where: { id: data.educationLevelId },
      select: { id: true, name: true },
    });
    if (!educationLevel) {
      throw new AppError(404, 'Jenjang pendidikan tidak ditemukan');
    }

    // 1. Cek kecocokan nama atau singkatan terhadap institusi VERIFIED sebelum membuat baris baru
    const verifiedMatch = await prisma.institution.findFirst({
      where: {
        verificationStatus: MASTER_DATA_STATUS.VERIFIED,
        OR: [
          { name: { equals: normalizedName, mode: 'insensitive' } },
          { shortName: { equals: normalizedName, mode: 'insensitive' } },
          ...(normalizedShortName
            ? [{ shortName: { equals: normalizedShortName, mode: 'insensitive' as const } }]
            : []),
        ],
      },
      include: INSTITUTION_INCLUDE,
    });

    if (verifiedMatch) {
      return {
        institution: verifiedMatch,
        outcome: 'ALREADY_VERIFIED' as const,
        created: false,
      };
    }

    // 2. Cek apakah intern ini sudah pernah mengusulkan nama yang sama
    const ownPendingMatch = await prisma.institution.findFirst({
      where: {
        verificationStatus: MASTER_DATA_STATUS.PENDING,
        proposedByUserId: userId,
        name: { equals: normalizedName, mode: 'insensitive' },
      },
      include: INSTITUTION_INCLUDE,
    });

    if (ownPendingMatch) {
      return {
        institution: ownPendingMatch,
        outcome: 'ALREADY_PROPOSED' as const,
        created: false,
      };
    }

    // 3. Anti-spam: batasi usulan PENDING aktif per akun
    const pendingCount = await prisma.institution.count({
      where: {
        verificationStatus: MASTER_DATA_STATUS.PENDING,
        proposedByUserId: userId,
      },
    });
    if (pendingCount >= MAX_PENDING_INSTITUTIONS_PER_USER) {
      throw new AppError(
        422,
        `Batas maksimal ${MAX_PENDING_INSTITUTIONS_PER_USER} usulan institusi yang menunggu verifikasi HR Admin telah tercapai.`,
      );
    }

    const normalizedLogo = this.normalizeLogo(data.logo);

    const created = await prisma.institution.create({
      data: {
        name: normalizedName,
        shortName: normalizedShortName || null,
        educationLevelId: educationLevel.id,
        province: data.province?.trim() || null,
        city: data.city?.trim() || null,
        logo: normalizedLogo ?? null,
        verificationStatus: MASTER_DATA_STATUS.PENDING,
        proposedByUserId: userId,
      },
      include: INSTITUTION_INCLUDE,
    });

    await recordMasterDataAudit({
      userId,
      module: 'INSTITUTION',
      action: 'PROPOSE_INSTITUTION',
      tableName: 'institutions',
      recordId: created.id,
      newData: created,
    });

    await notifyHrAdminsMasterDataProposed({
      proposerUserId: userId,
      title: 'Usulan Institusi Baru Menunggu Verifikasi',
      message: `Peserta mengusulkan institusi "${normalizedName}" (${educationLevel.name ?? 'Institusi'}). Tinjau di menu Universitas & Perguruan Tinggi untuk verifikasi atau penggabungan.`,
    });

    return {
      institution: created,
      outcome: 'PROPOSED' as const,
      created: true,
    };
  }

  // PUT /institutions/:institutionId (HR_ADMIN)
  public async update(id: string, data: InstitutionWriteInput) {
    const existing = await this.getById(id);
    const normalizedName = data.name !== undefined ? normalizeMasterDataName(data.name) : undefined;
    const normalizedLogo = this.normalizeLogo(data.logo);

    if (
      normalizedName &&
      existing.verificationStatus === MASTER_DATA_STATUS.VERIFIED &&
      normalizedName.toLowerCase() !== (existing.name ?? '').toLowerCase()
    ) {
      const duplicate = await prisma.institution.findFirst({
        where: {
          id: { not: id },
          verificationStatus: MASTER_DATA_STATUS.VERIFIED,
          name: { equals: normalizedName, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new AppError(409, 'Nama institusi terverifikasi tersebut sudah digunakan');
      }
    }

    const updated = await prisma.institution.update({
      where: { id },
      data: {
        ...(normalizedName !== undefined && { name: normalizedName }),
        ...(data.shortName !== undefined && {
          shortName: data.shortName ? normalizeMasterDataName(data.shortName) : null,
        }),
        ...(data.educationLevelId !== undefined && {
          educationLevelId: data.educationLevelId || null,
        }),
        ...(data.province !== undefined && { province: data.province.trim() || null }),
        ...(data.city !== undefined && { city: data.city.trim() || null }),
        ...(normalizedLogo !== undefined && { logo: normalizedLogo }),
      },
      include: INSTITUTION_INCLUDE,
    });

    if (normalizedLogo !== undefined && existing.logo && existing.logo !== updated.logo) {
      await this.cleanupUnusedLogo(existing.logo, id);
    }

    return updated;
  }

  // PATCH /institutions/:institutionId/verify (HR_ADMIN)
  public async verify(id: string, adminUserId: string, data: InstitutionWriteInput = {}) {
    const existing = await this.getById(id);
    const normalizedName = data.name !== undefined ? normalizeMasterDataName(data.name) : undefined;
    const targetName = normalizedName ?? existing.name ?? '';

    if (targetName) {
      const duplicate = await prisma.institution.findFirst({
        where: {
          id: { not: id },
          verificationStatus: MASTER_DATA_STATUS.VERIFIED,
          name: { equals: targetName, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new AppError(
          409,
          'Nama institusi ini sudah ada di daftar terverifikasi. Gunakan fitur Gabungkan (Merge).',
        );
      }
    }

    const normalizedLogo = this.normalizeLogo(data.logo);

    const verified = await prisma.institution.update({
      where: { id },
      data: {
        ...(normalizedName !== undefined && { name: normalizedName }),
        ...(data.shortName !== undefined && {
          shortName: data.shortName ? normalizeMasterDataName(data.shortName) : null,
        }),
        ...(data.educationLevelId !== undefined && {
          educationLevelId: data.educationLevelId || null,
        }),
        ...(data.province !== undefined && { province: data.province.trim() || null }),
        ...(data.city !== undefined && { city: data.city.trim() || null }),
        ...(normalizedLogo !== undefined && { logo: normalizedLogo }),
        verificationStatus: MASTER_DATA_STATUS.VERIFIED,
        verifiedByUserId: adminUserId,
        verifiedAt: new Date(),
      },
      include: INSTITUTION_INCLUDE,
    });

    if (normalizedLogo !== undefined && existing.logo && existing.logo !== verified.logo) {
      await this.cleanupUnusedLogo(existing.logo, id);
    }

    await recordMasterDataAudit({
      userId: adminUserId,
      module: 'INSTITUTION',
      action: 'VERIFY_INSTITUTION',
      tableName: 'institutions',
      recordId: id,
      oldData: existing,
      newData: verified,
    });

    await notifyMasterDataCurated({
      adminUserId,
      proposerUserId: existing.proposedByUserId,
      title: 'Usulan Institusi Disetujui',
      message: `Institusi "${verified.name ?? 'Usulan Anda'}" telah diverifikasi oleh HR Admin dan kini tercatat resmi di SIMAD.`,
    });

    return verified;
  }

  // POST /institutions/:institutionId/merge (HR_ADMIN)
  public async merge(sourceId: string, targetInstitutionId: string, adminUserId: string) {
    if (sourceId === targetInstitutionId) {
      throw new AppError(400, 'Institusi asal dan tujuan penggabungan tidak boleh sama.');
    }

    const { source, target } = await prisma.$transaction(async (tx) => {
      const src = await tx.institution.findUnique({
        where: { id: sourceId },
        include: { institutionMajors: true },
      });
      if (!src) {
        throw new AppError(404, 'Institusi asal penggabungan tidak ditemukan');
      }

      const tgt = await tx.institution.findUnique({
        where: { id: targetInstitutionId },
        include: { institutionMajors: true },
      });
      if (!tgt) {
        throw new AppError(404, 'Institusi tujuan penggabungan tidak ditemukan');
      }
      if (tgt.verificationStatus !== MASTER_DATA_STATUS.VERIFIED) {
        throw new AppError(400, 'Institusi tujuan penggabungan harus berstatus terverifikasi.');
      }

      // Gabungkan / pindahkan jurusan agar tidak bentrok FK InternProfile.majorId
      const targetMajorsByName = new Map<string, string>();
      for (const m of tgt.institutionMajors) {
        if (m.name) {
          targetMajorsByName.set(normalizeMasterDataName(m.name).toLowerCase(), m.id);
        }
      }

      for (const srcMajor of src.institutionMajors) {
        const normalizedMajorName = srcMajor.name
          ? normalizeMasterDataName(srcMajor.name).toLowerCase()
          : '';
        const matchingTargetMajorId = normalizedMajorName
          ? targetMajorsByName.get(normalizedMajorName)
          : undefined;

        if (matchingTargetMajorId) {
          await tx.internProfile.updateMany({
            where: { majorId: srcMajor.id },
            data: { institutionId: targetInstitutionId, majorId: matchingTargetMajorId },
          });
          await tx.institutionMajor.delete({ where: { id: srcMajor.id } });
        } else {
          await tx.institutionMajor.update({
            where: { id: srcMajor.id },
            data: { institutionId: targetInstitutionId },
          });
          if (normalizedMajorName) {
            targetMajorsByName.set(normalizedMajorName, srcMajor.id);
          }
        }
      }

      await tx.internProfile.updateMany({
        where: { institutionId: sourceId },
        data: { institutionId: targetInstitutionId },
      });

      await tx.institution.delete({ where: { id: sourceId } });

      return { source: src, target: tgt };
    });

    if (source.logo && source.logo !== target.logo) {
      await this.cleanupUnusedLogo(source.logo, sourceId);
    }

    await recordMasterDataAudit({
      userId: adminUserId,
      module: 'INSTITUTION',
      action: 'MERGE_INSTITUTION',
      tableName: 'institutions',
      recordId: targetInstitutionId,
      oldData: { id: source.id, name: source.name },
      newData: { mergedFromId: source.id, targetInstitutionId: target.id, targetName: target.name },
    });

    await notifyMasterDataCurated({
      adminUserId,
      proposerUserId: source.proposedByUserId,
      title: 'Usulan Institusi Diselaraskan HR Admin',
      message: `Data "${source.name ?? 'Institusi'}" digabungkan ke entri resmi "${target.name ?? 'Institusi Tujuan'}". Profil magang Anda otomatis terhubung ke data resmi tersebut.`,
    });

    return {
      mergedFromId: source.id,
      targetInstitutionId: target.id,
      targetInstitution: await this.getById(target.id),
    };
  }

  // DELETE /institutions/:institutionId (HR_ADMIN)
  public async delete(id: string, adminUserId?: string) {
    const existing = await this.getById(id);

    const finishedProfileCount = await prisma.internProfile.count({
      where: {
        institutionId: id,
        internships: {
          some: {
            status: {
              in: ['COMPLETED', 'CERTIFICATE_GENERATED', 'ARCHIVED'],
            },
          },
        },
      },
    });
    if (finishedProfileCount > 0) {
      throw new AppError(
        409,
        'Institusi sudah memiliki riwayat magang selesai atau arsip alumni. Gunakan fitur Gabungkan (Merge) agar catatan sertifikat dan statistik asal kampus tetap utuh.',
      );
    }

    const affectedProfiles = await prisma.internProfile.findMany({
      where: { institutionId: id },
      select: {
        id: true,
        userId: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
    });

    await prisma.$transaction(async (tx) => {
      if (affectedProfiles.length > 0) {
        await tx.internProfile.updateMany({
          where: { institutionId: id },
          data: { institutionId: null, majorId: null },
        });
      }
      await tx.institutionMajor.deleteMany({ where: { institutionId: id } });
      await tx.institution.delete({ where: { id } });
    });

    if (existing.logo) {
      await this.cleanupUnusedLogo(existing.logo, id);
    }

    await recordMasterDataAudit({
      userId: adminUserId,
      module: 'INSTITUTION',
      action: 'DELETE_INSTITUTION',
      tableName: 'institutions',
      recordId: id,
      oldData: {
        id: existing.id,
        name: existing.name,
        detachedProfilesCount: affectedProfiles.length,
      },
    });

    const notifiedUserIds = new Set<string>();
    if (affectedProfiles.length > 0) {
      const affectedUserIds = Array.from(
        new Set(affectedProfiles.map((p) => p.userId).filter(Boolean)),
      );
      if (affectedUserIds.length > 0 && typeof notificationService?.send === 'function') {
        await notificationService
          .send(adminUserId ?? null, {
            typeCode: 'MASTER_DATA_CURATED',
            title: 'Institusi Pendidikan Perlu Dipilih Ulang',
            message: `Institusi "${existing.name ?? 'sebelumnya'}" telah dihapus oleh HR Admin. Silakan buka Profil Magang untuk memilih ulang Institusi Pendidikan Anda.`,
            userIds: affectedUserIds,
          })
          .catch(() => null);
      }
      for (const p of affectedProfiles) {
        const u = p.user;
        if (!u?.id || notifiedUserIds.has(u.id)) continue;
        notifiedUserIds.add(u.id);
        if (u.email) {
          await sendInstitutionActionEmail({
            to: u.email,
            fullName: u.fullName,
            variant: 'DETACHED_RESELECT',
            itemName: existing.name ?? 'Institusi sebelumnya',
            itemType: 'Institusi Pendidikan',
          }).catch(() => null);
        }
      }
    }

    if (
      existing.verificationStatus === MASTER_DATA_STATUS.PENDING &&
      existing.proposedByUserId &&
      !notifiedUserIds.has(existing.proposedByUserId) &&
      typeof prisma.user?.findUnique === 'function'
    ) {
      try {
        const proposer = await prisma.user.findUnique({
          where: { id: existing.proposedByUserId },
          select: { id: true, fullName: true, email: true },
        });
        if (proposer?.id && typeof notificationService?.send === 'function') {
          await notificationService
            .send(adminUserId ?? null, {
              typeCode: 'MASTER_DATA_CURATED',
              title: 'Usulan Institusi Dihapus',
              message: `Usulan institusi "${existing.name ?? 'sebelumnya'}" telah dihapus dari antrean oleh HR Admin.`,
              userIds: [proposer.id],
            })
            .catch(() => null);
        }
        if (proposer?.email) {
          await sendInstitutionActionEmail({
            to: proposer.email,
            fullName: proposer.fullName,
            variant: 'MASTER_DATA_REMOVED',
            itemName: existing.name ?? 'Institusi',
            itemType: 'Institusi Pendidikan',
          }).catch(() => null);
        }
      } catch {
        // Best-effort proposer notification
      }
    }

    return existing;
  }
}

export default new InstitutionService();
