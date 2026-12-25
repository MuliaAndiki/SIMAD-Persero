import { AppError } from '@/http/error';
import type { AuthUser } from '@/types/auth.types';
import {
  type CreateRfidCardBody,
  type IotRequestMeta,
  type RevokeRfidCardBody,
  type RfidCardQuery,
  RfidCardStatus,
  type UpdateRfidCardBody,
} from '@/types/iot.types';
import { createAuditLog } from '@/utils/audit.util';
import { normalizeRfidUid } from '@/utils/iot.util';
import prisma from '../../prisma/client';

function hasRole(user: AuthUser, role: string): boolean {
  return (user.roles ?? []).some((r) => r.toLowerCase() === role.toLowerCase());
}

/**
 * Service layer manajemen kartu RFID (`RfidCard`) — KF-04 s/d KF-06 & Gambar 3.8B:
 * - Normalisasi UID ISO/IEC 14443A uppercase tanpa pemisah
 * - Penegakan maks 1 kartu `ACTIVE` per `InternProfile` (tolak 409 atau otomatis cabut
 *   kartu lama secara atomik dalam `$transaction` jika `replaceExisting: true`)
 * - RBAC office-scoped untuk `receptionist` (penolakan 403 lintas kantor)
 */
class RfidCardService {
  private readonly cardInclude = {
    internProfile: {
      select: {
        id: true,
        studentNumber: true,
        user: { select: { id: true, fullName: true, email: true } },
        internships: {
          orderBy: { createdAt: 'desc' as const },
          take: 3,
          select: {
            id: true,
            status: true,
            officeLocationId: true,
            officeLocation: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
          },
        },
      },
    },
    issuedBy: { select: { id: true, fullName: true, email: true } },
    revokedBy: { select: { id: true, fullName: true, email: true } },
  } as const;

  private assertInternOfficeScope(
    actor: AuthUser,
    internships: Array<{ officeLocationId: string | null }> | null | undefined,
  ): void {
    if (hasRole(actor, 'hr_admin')) return;

    if (hasRole(actor, 'receptionist')) {
      const hasMatchingOffice =
        Boolean(actor.officeId) &&
        Array.isArray(internships) &&
        internships.some((item) => item.officeLocationId === actor.officeId);

      if (!hasMatchingOffice) {
        throw new AppError(
          403,
          'Akses ditolak. Resepsionis hanya dapat mengelola kartu RFID peserta pada kantor penempatannya.',
        );
      }
      return;
    }

    throw new AppError(403, 'Akses ditolak. Peran Anda tidak diizinkan mengelola kartu RFID.');
  }

  private serialize(card: any) {
    const latestInternship =
      card.internProfile?.internships?.find((i: any) => i.status === 'ACTIVE') ??
      card.internProfile?.internships?.[0] ??
      null;

    return {
      id: card.id,
      uid: card.uid,
      internProfileId: card.internProfileId ?? null,
      label: card.label ?? null,
      status: card.status,
      issuedAt: card.issuedAt ?? null,
      revokedAt: card.revokedAt ?? null,
      revokeReason: card.revokeReason ?? null,
      issuedBy: card.issuedBy ?? null,
      revokedBy: card.revokedBy ?? null,
      intern: card.internProfile
        ? {
            internProfileId: card.internProfile.id,
            studentNumber: card.internProfile.studentNumber,
            userId: card.internProfile.user?.id ?? null,
            fullName: card.internProfile.user?.fullName ?? null,
            email: card.internProfile.user?.email ?? null,
            activeInternship: latestInternship,
          }
        : null,
      createdAt: card.createdAt,
      updatedAt: card.updatedAt,
    };
  }

  // ── List RFID Cards ────────────────────────────────────────────────────────

  public async list(actor: AuthUser, query: RfidCardQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const andFilters: Record<string, unknown>[] = [{ deletedAt: null }];

    if (!hasRole(actor, 'hr_admin') && hasRole(actor, 'receptionist')) {
      if (!actor.officeId) {
        return { data: [], meta: { page, limit, total: 0, totalPages: 1 } };
      }
      andFilters.push({
        OR: [
          { internProfileId: null },
          {
            internProfile: {
              internships: {
                some: { officeLocationId: actor.officeId },
              },
            },
          },
        ],
      });
    } else if (query.officeLocationId) {
      andFilters.push({
        internProfile: {
          internships: {
            some: { officeLocationId: query.officeLocationId },
          },
        },
      });
    }

    if (query.status) {
      andFilters.push({ status: query.status.toUpperCase() });
    }

    if (query.internProfileId) {
      andFilters.push({ internProfileId: query.internProfileId });
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      const normalizedMaybeUid = normalizeRfidUid(q);
      andFilters.push({
        OR: [
          { uid: { contains: normalizedMaybeUid ?? q.toUpperCase(), mode: 'insensitive' } },
          { label: { contains: q, mode: 'insensitive' } },
          { internProfile: { studentNumber: { contains: q, mode: 'insensitive' } } },
          { internProfile: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
        ],
      });
    }

    const where = andFilters.length === 1 ? andFilters[0] : { AND: andFilters };

    const [items, total] = await Promise.all([
      prisma.rfidCard.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: limit,
        include: this.cardInclude,
      }),
      prisma.rfidCard.count({ where }),
    ]);

    return {
      data: items.map((c) => this.serialize(c)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  // ── Register & Bind RFID Card ──────────────────────────────────────────────

  public async register(actor: AuthUser, body: CreateRfidCardBody, meta: IotRequestMeta) {
    const uid = normalizeRfidUid(body.uid);
    if (!uid) {
      throw new AppError(
        400,
        'Format UID kartu RFID tidak valid. Gunakan 4, 7, atau 10 byte heksadesimal (mis. A1B2C3D4).',
      );
    }

    const existingByUid = await prisma.rfidCard.findFirst({
      where: { uid },
    });
    if (existingByUid && !existingByUid.deletedAt) {
      throw new AppError(409, `Kartu RFID dengan UID ${uid} sudah terdaftar.`);
    }

    const internProfileId = body.internProfileId ?? null;
    if (internProfileId) {
      const internProfile = await prisma.internProfile.findFirst({
        where: { id: internProfileId, deletedAt: null },
        include: {
          internships: { select: { id: true, status: true, officeLocationId: true } },
        },
      });
      if (!internProfile) {
        throw new AppError(404, 'Profil peserta magang tidak ditemukan.');
      }

      this.assertInternOfficeScope(actor, internProfile.internships);

      const activeCard = await prisma.rfidCard.findFirst({
        where: {
          internProfileId,
          status: RfidCardStatus.ACTIVE,
          deletedAt: null,
        },
        select: { id: true, uid: true },
      });

      if (activeCard && !body.replaceExisting) {
        throw new AppError(
          409,
          `Peserta sudah memiliki kartu RFID aktif (${activeCard.uid}). Aktifkan opsi replaceExisting untuk mengganti kartu lama secara otomatis.`,
        );
      }
    }

    const now = new Date();
    const saved = await prisma.$transaction(async (tx) => {
      let revokedCount = 0;

      if (internProfileId && body.replaceExisting) {
        const revoked = await tx.rfidCard.updateMany({
          where: {
            internProfileId,
            status: RfidCardStatus.ACTIVE,
            deletedAt: null,
          },
          data: {
            status: RfidCardStatus.REVOKED,
            revokedAt: now,
            revokedById: actor.id,
            revokeReason: 'Diganti otomatis saat pendaftaran kartu RFID baru.',
          },
        });
        revokedCount = revoked.count;
      }

      const card = existingByUid
        ? await tx.rfidCard.update({
            where: { id: existingByUid.id },
            data: {
              internProfileId,
              label: body.label?.trim() || null,
              status: RfidCardStatus.ACTIVE,
              issuedAt: now,
              issuedById: actor.id,
              revokedAt: null,
              revokedById: null,
              revokeReason: null,
              deletedAt: null,
            },
            include: this.cardInclude,
          })
        : await tx.rfidCard.create({
            data: {
              uid,
              internProfileId,
              label: body.label?.trim() || null,
              status: RfidCardStatus.ACTIVE,
              issuedAt: now,
              issuedById: actor.id,
            },
            include: this.cardInclude,
          });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'RFID_CARD',
        action: 'REGISTER',
        tableName: 'rfid_cards',
        recordId: card.id,
        newData: {
          uid: card.uid,
          internProfileId: card.internProfileId,
          label: card.label,
          status: card.status,
          replacedPreviousActiveCount: revokedCount,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return card;
    });

    return this.serialize(saved);
  }

  // ── Update / Rebind RFID Card ──────────────────────────────────────────────

  public async update(
    actor: AuthUser,
    cardId: string,
    body: UpdateRfidCardBody,
    meta: IotRequestMeta,
  ) {
    const existing = await prisma.rfidCard.findFirst({
      where: { id: cardId, deletedAt: null },
      include: {
        internProfile: {
          include: {
            internships: { select: { id: true, status: true, officeLocationId: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new AppError(404, 'Kartu RFID tidak ditemukan.');
    }

    if (existing.internProfile) {
      this.assertInternOfficeScope(actor, existing.internProfile.internships);
    }

    const nextInternProfileId =
      body.internProfileId !== undefined ? body.internProfileId : existing.internProfileId;
    const nextStatus = body.status ?? (existing.status as RfidCardStatus);

    if (body.internProfileId) {
      const targetIntern = await prisma.internProfile.findFirst({
        where: { id: body.internProfileId, deletedAt: null },
        include: {
          internships: { select: { id: true, status: true, officeLocationId: true } },
        },
      });
      if (!targetIntern) {
        throw new AppError(404, 'Profil peserta magang tujuan tidak ditemukan.');
      }
      this.assertInternOfficeScope(actor, targetIntern.internships);
    }

    if (nextInternProfileId && nextStatus === RfidCardStatus.ACTIVE) {
      const conflicting = await prisma.rfidCard.findFirst({
        where: {
          internProfileId: nextInternProfileId,
          status: RfidCardStatus.ACTIVE,
          deletedAt: null,
          id: { not: existing.id },
        },
        select: { id: true, uid: true },
      });

      if (conflicting && !body.replaceExisting) {
        throw new AppError(
          409,
          `Peserta sudah memiliki kartu RFID aktif (${conflicting.uid}). Kirim replaceExisting=true untuk mengganti kartu lama.`,
        );
      }
    }

    const now = new Date();
    const isRevokingStatus =
      nextStatus === RfidCardStatus.REVOKED || nextStatus === RfidCardStatus.LOST;

    const updated = await prisma.$transaction(async (tx) => {
      if (nextInternProfileId && nextStatus === RfidCardStatus.ACTIVE && body.replaceExisting) {
        await tx.rfidCard.updateMany({
          where: {
            internProfileId: nextInternProfileId,
            status: RfidCardStatus.ACTIVE,
            deletedAt: null,
            id: { not: existing.id },
          },
          data: {
            status: RfidCardStatus.REVOKED,
            revokedAt: now,
            revokedById: actor.id,
            revokeReason: 'Diganti otomatis saat pengaktifan kartu RFID lain.',
          },
        });
      }

      const card = await tx.rfidCard.update({
        where: { id: existing.id },
        data: {
          ...(body.internProfileId !== undefined ? { internProfileId: body.internProfileId } : {}),
          ...(body.label !== undefined ? { label: body.label ? body.label.trim() : null } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.status !== undefined && isRevokingStatus
            ? { revokedAt: now, revokedById: actor.id }
            : {}),
          ...(body.status === RfidCardStatus.ACTIVE
            ? { revokedAt: null, revokedById: null, revokeReason: null }
            : {}),
        },
        include: this.cardInclude,
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'RFID_CARD',
        action: 'UPDATE',
        tableName: 'rfid_cards',
        recordId: card.id,
        oldData: {
          internProfileId: existing.internProfileId,
          label: existing.label,
          status: existing.status,
        },
        newData: {
          internProfileId: card.internProfileId,
          label: card.label,
          status: card.status,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return card;
    });

    return this.serialize(updated);
  }

  // ── Revoke / Block Lost RFID Card ──────────────────────────────────────────

  public async revoke(
    actor: AuthUser,
    cardId: string,
    body: RevokeRfidCardBody | undefined,
    meta: IotRequestMeta,
  ) {
    const existing = await prisma.rfidCard.findFirst({
      where: { id: cardId, deletedAt: null },
      include: {
        internProfile: {
          include: {
            internships: { select: { id: true, status: true, officeLocationId: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new AppError(404, 'Kartu RFID tidak ditemukan.');
    }

    if (existing.internProfile) {
      this.assertInternOfficeScope(actor, existing.internProfile.internships);
    }

    const nextStatus =
      body?.status === RfidCardStatus.LOST ? RfidCardStatus.LOST : RfidCardStatus.REVOKED;
    const reason = body?.reason?.trim() || 'Dicabut / diblokir oleh pengelola SIMAD.';
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const card = await tx.rfidCard.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          revokedAt: now,
          revokedById: actor.id,
          revokeReason: reason,
        },
        include: this.cardInclude,
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'RFID_CARD',
        action: 'REVOKE',
        tableName: 'rfid_cards',
        recordId: card.id,
        oldData: { status: existing.status },
        newData: { status: card.status, revokeReason: reason },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return card;
    });

    return this.serialize(updated);
  }

  // ── Soft Delete RFID Card ──────────────────────────────────────────────────

  public async remove(actor: AuthUser, cardId: string, meta: IotRequestMeta) {
    const existing = await prisma.rfidCard.findFirst({
      where: { id: cardId, deletedAt: null },
      include: {
        internProfile: {
          include: {
            internships: { select: { id: true, status: true, officeLocationId: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new AppError(404, 'Kartu RFID tidak ditemukan.');
    }

    if (existing.internProfile) {
      this.assertInternOfficeScope(actor, existing.internProfile.internships);
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.rfidCard.update({
        where: { id: existing.id },
        data: {
          deletedAt: now,
          status: RfidCardStatus.REVOKED,
          revokedAt: existing.revokedAt ?? now,
          revokedById: actor.id,
          revokeReason: existing.revokeReason ?? 'Kartu RFID dihapus (soft delete).',
        },
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'RFID_CARD',
        action: 'DELETE',
        tableName: 'rfid_cards',
        recordId: existing.id,
        oldData: {
          uid: existing.uid,
          internProfileId: existing.internProfileId,
          status: existing.status,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    });

    return { id: existing.id, deletedAt: now };
  }
}

export default new RfidCardService();
