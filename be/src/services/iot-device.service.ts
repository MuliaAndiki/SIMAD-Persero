import { AppError } from '@/http/error';
import type { AuthUser } from '@/types/auth.types';
import {
  type AuthenticatedIotDevice,
  type ClaimIotDeviceBody,
  type CreateIotDeviceBody,
  IotAttendanceAction,
  IotDeviceMode,
  type IotDeviceQuery,
  type IotHeartbeatBody,
  type IotProvisionPollBody,
  IotProvisioningStatus,
  type IotRequestMeta,
  type UpdateIotDeviceBody,
} from '@/types/iot.types';
import { createAuditLog } from '@/utils/audit.util';
import { WIB_OFFSET_MS, getWibParts } from '@/utils/date.util';
import { generateClaimCode, generateDeviceCode, generateIotApiKey } from '@/utils/iot.util';
import prisma from '../../prisma/client';

export const IOT_DEVICE_ONLINE_THRESHOLD_MS = 2 * 60 * 1000; // 2 menit

/**
 * Helper terpusat untuk menilai apakah perangkat pembaca RFID sedang online
 * berdasarkan status aktif, status provisioning ACTIVE, dan heartbeat terakhir.
 */
export function isIotDeviceOnline(
  device: {
    isActive?: boolean;
    provisioningStatus?: string | null;
    lastSeenAt?: Date | string | null;
  },
  nowMs = Date.now(),
): boolean {
  if (!device.isActive || device.provisioningStatus !== IotProvisioningStatus.ACTIVE) {
    return false;
  }
  if (!device.lastSeenAt) return false;
  const seen = device.lastSeenAt instanceof Date ? device.lastSeenAt : new Date(device.lastSeenAt);
  if (Number.isNaN(seen.getTime())) return false;
  return nowMs - seen.getTime() <= IOT_DEVICE_ONLINE_THRESHOLD_MS;
}
const PENDING_API_KEY_TTL_MS = 15 * 60 * 1000; // 15 menit setelah klaim HR Admin

function hasRole(user: AuthUser, role: string): boolean {
  return (user.roles ?? []).some((r) => r.toLowerCase() === role.toLowerCase());
}

function parseOptionalBoolean(val: unknown): boolean | undefined {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return undefined;
}

function formatWibIsoTimestamp(now: Date): string {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS);
  const year = wib.getUTCFullYear();
  const month = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wib.getUTCDate()).padStart(2, '0');
  const hours = String(wib.getUTCHours()).padStart(2, '0');
  const minutes = String(wib.getUTCMinutes()).padStart(2, '0');
  const seconds = String(wib.getUTCSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+07:00`;
}

/**
 * Service layer manajemen perangkat IoT ESP32-S3 (`IotDevice`):
 * - Alur Self-Provisioning / Claim (Gambar 3.8A)
 * - Heartbeat monitoring (lastSeenAt, mode, waktu server WIB)
 * - CRUD perangkat, toggle Quick-Scan (`ENROLLMENT`), latest-scan, dan rotasi API Key
 */
class IotDeviceService {
  private readonly deviceInclude = {
    officeLocation: { select: { id: true, name: true } },
    registeredBy: { select: { id: true, fullName: true, email: true } },
  } as const;

  private assertOfficeScope(actor: AuthUser, officeLocationId: string | null | undefined): void {
    if (hasRole(actor, 'hr_admin')) return;

    if (hasRole(actor, 'receptionist')) {
      if (!actor.officeId || !officeLocationId || actor.officeId !== officeLocationId) {
        throw new AppError(
          403,
          'Akses ditolak. Resepsionis hanya dapat mengelola perangkat pada kantor penempatannya.',
        );
      }
      return;
    }

    throw new AppError(403, 'Akses ditolak. Peran Anda tidak diizinkan mengakses perangkat IoT.');
  }

  private serialize(device: any) {
    const lastSeenAt = device.lastSeenAt ? new Date(device.lastSeenAt) : null;
    const isOnline = isIotDeviceOnline({
      isActive: device.isActive,
      provisioningStatus: device.provisioningStatus,
      lastSeenAt,
    });

    return {
      id: device.id,
      deviceCode: device.deviceCode ?? null,
      chipId: device.chipId ?? null,
      claimCode:
        device.provisioningStatus === IotProvisioningStatus.PENDING
          ? (device.claimCode ?? null)
          : null,
      provisioningStatus: device.provisioningStatus,
      mode: device.mode,
      name: device.name,
      officeLocationId: device.officeLocationId ?? null,
      officeLocation: device.officeLocation ?? null,
      apiKeyPrefix: device.apiKeyPrefix ?? null,
      isActive: Boolean(device.isActive),
      isOnline,
      firmwareVersion: device.firmwareVersion ?? null,
      ipAddress: device.ipAddress ?? null,
      lastSeenAt: device.lastSeenAt ?? null,
      registeredById: device.registeredById ?? null,
      registeredBy: device.registeredBy ?? null,
      createdAt: device.createdAt,
      updatedAt: device.updatedAt,
    };
  }

  private async resolveUniqueDeviceCode(
    requestedCode: string | undefined,
    officeName: string | null | undefined,
    excludeDeviceId?: string,
  ): Promise<string> {
    if (requestedCode?.trim()) {
      const normalized = requestedCode.trim().toUpperCase();
      const existing = await prisma.iotDevice.findFirst({
        where: {
          deviceCode: normalized,
          ...(excludeDeviceId ? { id: { not: excludeDeviceId } } : {}),
        },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(409, `Kode perangkat "${normalized}" sudah digunakan.`);
      }
      return normalized;
    }

    const total = await prisma.iotDevice.count();
    for (let offset = 1; offset <= 25; offset += 1) {
      const candidate = generateDeviceCode(officeName ?? 'PLN', total + offset);
      const conflict = await prisma.iotDevice.findFirst({
        where: { deviceCode: candidate },
        select: { id: true },
      });
      if (!conflict) return candidate;
    }

    return generateDeviceCode(officeName ?? 'PLN', Date.now() % 10000);
  }

  // ── ESP32-S3 Gateway: Self-Provisioning Poll (Gambar 3.8A) ─────────────────

  public async pollProvision(body: IotProvisionPollBody, clientIp: string | null) {
    const now = new Date();
    const chipId = body.chipId.trim().toUpperCase();
    const resolvedIp = body.ipAddress?.trim() || clientIp || null;
    const firmwareVersion = body.firmwareVersion?.trim() || null;

    const existing = await prisma.iotDevice.findFirst({
      where: { chipId, deletedAt: null },
      include: { officeLocation: { select: { id: true, name: true } } },
    });

    if (!existing) {
      const claimCode = generateClaimCode();
      const created = await prisma.iotDevice.create({
        data: {
          chipId,
          claimCode,
          provisioningStatus: IotProvisioningStatus.PENDING,
          mode: IotDeviceMode.ATTENDANCE,
          name: `ESP32-${chipId.slice(-6)}`,
          isActive: false,
          firmwareVersion,
          ipAddress: resolvedIp,
          lastSeenAt: now,
        },
      });

      return {
        status: IotProvisioningStatus.PENDING,
        deviceId: created.id,
        chipId: created.chipId,
        claimCode: created.claimCode,
        pollIntervalSeconds: 5,
        message: 'Perangkat baru terdaftar. Masukkan kode klaim pada Web Admin SIMAD.',
      };
    }

    if (existing.provisioningStatus === IotProvisioningStatus.PENDING) {
      const claimCode = existing.claimCode || generateClaimCode();
      await prisma.iotDevice.update({
        where: { id: existing.id },
        data: {
          claimCode,
          lastSeenAt: now,
          ...(firmwareVersion ? { firmwareVersion } : {}),
          ...(resolvedIp ? { ipAddress: resolvedIp } : {}),
        },
      });

      return {
        status: IotProvisioningStatus.PENDING,
        deviceId: existing.id,
        chipId: existing.chipId,
        claimCode,
        pollIntervalSeconds: 5,
        message: 'Menunggu klaim oleh HR Admin pada Web SIMAD.',
      };
    }

    if (existing.provisioningStatus === IotProvisioningStatus.CLAIMED) {
      const hasToken = Boolean(existing.pendingApiKeyToken);
      const isExpired = Boolean(
        existing.pendingApiKeyExpiresAt &&
          existing.pendingApiKeyExpiresAt.getTime() < now.getTime(),
      );

      if (!hasToken || isExpired) {
        throw new AppError(
          410,
          'Token klaim perangkat telah kedaluwarsa. Minta HR Admin merotasi API Key perangkat.',
        );
      }

      const rawApiKey = existing.pendingApiKeyToken as string;
      const delivered = await prisma.$transaction(async (tx) => {
        const res = await tx.iotDevice.updateMany({
          where: {
            id: existing.id,
            provisioningStatus: IotProvisioningStatus.CLAIMED,
            pendingApiKeyToken: rawApiKey,
          },
          data: {
            provisioningStatus: IotProvisioningStatus.ACTIVE,
            pendingApiKeyToken: null,
            pendingApiKeyExpiresAt: null,
            isActive: true,
            lastSeenAt: now,
            ...(firmwareVersion ? { firmwareVersion } : {}),
            ...(resolvedIp ? { ipAddress: resolvedIp } : {}),
          },
        });
        return res.count > 0;
      });

      if (!delivered) {
        return {
          status: 'ALREADY_ACTIVE',
          deviceId: existing.id,
          deviceCode: existing.deviceCode,
          name: existing.name,
          mode: existing.mode,
          message: 'Perangkat sudah aktif. Kredensial tidak dikirim ulang demi keamanan.',
        };
      }

      return {
        status: IotProvisioningStatus.CLAIMED,
        deviceId: existing.id,
        deviceCode: existing.deviceCode,
        name: existing.name,
        officeLocationId: existing.officeLocationId,
        officeName: existing.officeLocation?.name ?? null,
        mode: existing.mode,
        apiKey: rawApiKey,
        apiKeyPrefix: existing.apiKeyPrefix,
        message:
          'Klaim berhasil. Simpan X-API-Key pada NVS ESP32-S3; kredensial hanya dikirim satu kali.',
      };
    }

    if (existing.provisioningStatus === IotProvisioningStatus.ACTIVE) {
      await prisma.iotDevice.update({
        where: { id: existing.id },
        data: {
          lastSeenAt: now,
          ...(firmwareVersion ? { firmwareVersion } : {}),
          ...(resolvedIp ? { ipAddress: resolvedIp } : {}),
        },
      });

      return {
        status: 'ALREADY_ACTIVE',
        deviceId: existing.id,
        deviceCode: existing.deviceCode,
        name: existing.name,
        mode: existing.mode,
        message: 'Perangkat sudah aktif. Kredensial tidak dikirim ulang demi keamanan.',
      };
    }

    return {
      status: IotProvisioningStatus.REVOKED,
      deviceId: existing.id,
      deviceCode: existing.deviceCode,
      message: 'Perangkat telah dicabut oleh HR Admin.',
    };
  }

  // ── ESP32-S3 Gateway: Heartbeat ────────────────────────────────────────────

  public async heartbeat(
    device: AuthenticatedIotDevice,
    body: IotHeartbeatBody | undefined,
    clientIp: string | null,
  ) {
    const now = new Date();
    const wib = getWibParts(now);
    const resolvedIp = body?.ipAddress?.trim() || clientIp || undefined;
    const firmwareVersion = body?.firmwareVersion?.trim() || undefined;

    const updated = await prisma.iotDevice.update({
      where: { id: device.id },
      data: {
        lastSeenAt: now,
        ...(firmwareVersion ? { firmwareVersion } : {}),
        ...(resolvedIp ? { ipAddress: resolvedIp } : {}),
      },
      select: {
        id: true,
        deviceCode: true,
        name: true,
        officeLocationId: true,
        mode: true,
        isActive: true,
        firmwareVersion: true,
        lastSeenAt: true,
      },
    });

    return {
      deviceId: updated.id,
      deviceCode: updated.deviceCode,
      name: updated.name,
      officeLocationId: updated.officeLocationId,
      officeName: device.officeName,
      mode: updated.mode,
      isActive: updated.isActive,
      firmwareVersion: updated.firmwareVersion,
      lastSeenAt: updated.lastSeenAt,
      serverTimeWib: formatWibIsoTimestamp(now),
      serverDateWib: wib.dateStr,
      serverEpochMs: now.getTime(),
      wifiRssi: body?.wifiRssi ?? null,
    };
  }

  // ── Admin / Receptionist: List & Detail ────────────────────────────────────

  public async list(actor: AuthUser, query: IotDeviceQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { deletedAt: null };

    if (!hasRole(actor, 'hr_admin') && hasRole(actor, 'receptionist')) {
      if (!actor.officeId) {
        return { data: [], meta: { page, limit, total: 0, totalPages: 1 } };
      }
      where.officeLocationId = actor.officeId;
    } else if (query.officeLocationId) {
      where.officeLocationId = query.officeLocationId;
    }

    if (query.provisioningStatus) {
      where.provisioningStatus = query.provisioningStatus.toUpperCase();
    }

    if (query.mode) {
      where.mode = query.mode.toUpperCase();
    }

    const parsedActive = parseOptionalBoolean(query.isActive);
    if (parsedActive !== undefined) {
      where.isActive = parsedActive;
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { deviceCode: { contains: q, mode: 'insensitive' } },
        { chipId: { contains: q, mode: 'insensitive' } },
        { claimCode: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.iotDevice.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: limit,
        include: this.deviceInclude,
      }),
      prisma.iotDevice.count({ where }),
    ]);

    return {
      data: items.map((d) => this.serialize(d)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  public async getById(actor: AuthUser, deviceId: string) {
    const device = await prisma.iotDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
      include: {
        ...this.deviceInclude,
        attendanceLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!device) {
      throw new AppError(404, 'Perangkat IoT tidak ditemukan.');
    }

    this.assertOfficeScope(actor, device.officeLocationId);

    return {
      ...this.serialize(device),
      recentLogs: device.attendanceLogs ?? [],
    };
  }

  // ── HR Admin: Create Manual ────────────────────────────────────────────────

  public async createManual(actor: AuthUser, body: CreateIotDeviceBody, meta: IotRequestMeta) {
    const office = await prisma.officeLocation.findUnique({
      where: { id: body.officeLocationId },
      select: { id: true, name: true },
    });
    if (!office) {
      throw new AppError(404, 'Lokasi kantor tidak ditemukan.');
    }

    const deviceCode = await this.resolveUniqueDeviceCode(body.deviceCode, office.name);
    const key = generateIotApiKey();

    const created = await prisma.$transaction(async (tx) => {
      const device = await tx.iotDevice.create({
        data: {
          deviceCode,
          provisioningStatus: IotProvisioningStatus.ACTIVE,
          mode: body.mode ?? IotDeviceMode.ATTENDANCE,
          name: body.name.trim(),
          officeLocationId: office.id,
          apiKeyHash: key.hash,
          apiKeyPrefix: key.prefix,
          isActive: body.isActive ?? true,
          firmwareVersion: body.firmwareVersion?.trim() || null,
          registeredById: actor.id,
        },
        include: this.deviceInclude,
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'IOT_DEVICE',
        action: 'CREATE',
        tableName: 'iot_devices',
        recordId: device.id,
        newData: {
          deviceCode: device.deviceCode,
          name: device.name,
          officeLocationId: device.officeLocationId,
          mode: device.mode,
          isActive: device.isActive,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return device;
    });

    return {
      device: this.serialize(created),
      apiKey: key.rawKey,
    };
  }

  // ── HR Admin: Claim Pending Device (Gambar 3.8A) ───────────────────────────

  public async claimPending(
    actor: AuthUser,
    deviceId: string,
    body: ClaimIotDeviceBody,
    meta: IotRequestMeta,
  ) {
    const existing = await prisma.iotDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
    });

    if (!existing) {
      throw new AppError(404, 'Perangkat IoT tidak ditemukan.');
    }

    if (existing.provisioningStatus !== IotProvisioningStatus.PENDING) {
      throw new AppError(409, 'Perangkat IoT tidak berada dalam status PENDING klaim.');
    }

    const expectedClaimCode = (existing.claimCode ?? '').trim().toUpperCase();
    const providedClaimCode = body.claimCode.trim().toUpperCase();
    if (!expectedClaimCode || providedClaimCode !== expectedClaimCode) {
      throw new AppError(400, 'Kode klaim tidak cocok dengan kode yang tampil di perangkat.');
    }

    const office = await prisma.officeLocation.findUnique({
      where: { id: body.officeLocationId },
      select: { id: true, name: true },
    });
    if (!office) {
      throw new AppError(404, 'Lokasi kantor tidak ditemukan.');
    }

    const deviceCode = await this.resolveUniqueDeviceCode(
      body.deviceCode,
      office.name,
      existing.id,
    );
    const key = generateIotApiKey();
    const expiresAt = new Date(Date.now() + PENDING_API_KEY_TTL_MS);

    const updated = await prisma.$transaction(async (tx) => {
      const device = await tx.iotDevice.update({
        where: { id: existing.id },
        data: {
          deviceCode,
          name: body.name.trim(),
          officeLocationId: office.id,
          provisioningStatus: IotProvisioningStatus.CLAIMED,
          apiKeyHash: key.hash,
          apiKeyPrefix: key.prefix,
          pendingApiKeyToken: key.rawKey,
          pendingApiKeyExpiresAt: expiresAt,
          isActive: true,
          registeredById: actor.id,
        },
        include: this.deviceInclude,
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'IOT_DEVICE',
        action: 'CLAIM',
        tableName: 'iot_devices',
        recordId: device.id,
        oldData: {
          provisioningStatus: existing.provisioningStatus,
          chipId: existing.chipId,
        },
        newData: {
          provisioningStatus: device.provisioningStatus,
          deviceCode: device.deviceCode,
          name: device.name,
          officeLocationId: device.officeLocationId,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return device;
    });

    return {
      device: this.serialize(updated),
      pendingApiKeyExpiresAt: expiresAt,
      message:
        'Perangkat berhasil diklaim. ESP32-S3 akan otomatis menerima kredensial pada polling berikutnya.',
    };
  }

  // ── HR Admin: Update Device ────────────────────────────────────────────────

  public async update(
    actor: AuthUser,
    deviceId: string,
    body: UpdateIotDeviceBody,
    meta: IotRequestMeta,
  ) {
    const existing = await prisma.iotDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
    });
    if (!existing) {
      throw new AppError(404, 'Perangkat IoT tidak ditemukan.');
    }

    if (body.officeLocationId) {
      const office = await prisma.officeLocation.findUnique({
        where: { id: body.officeLocationId },
        select: { id: true },
      });
      if (!office) {
        throw new AppError(404, 'Lokasi kantor tidak ditemukan.');
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const device = await tx.iotDevice.update({
        where: { id: existing.id },
        data: {
          ...(body.name !== undefined ? { name: body.name.trim() } : {}),
          ...(body.officeLocationId !== undefined
            ? { officeLocationId: body.officeLocationId }
            : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          ...(body.mode !== undefined ? { mode: body.mode } : {}),
          ...(body.firmwareVersion !== undefined
            ? { firmwareVersion: body.firmwareVersion.trim() }
            : {}),
        },
        include: this.deviceInclude,
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'IOT_DEVICE',
        action: 'UPDATE',
        tableName: 'iot_devices',
        recordId: device.id,
        oldData: {
          name: existing.name,
          officeLocationId: existing.officeLocationId,
          isActive: existing.isActive,
          mode: existing.mode,
        },
        newData: {
          name: device.name,
          officeLocationId: device.officeLocationId,
          isActive: device.isActive,
          mode: device.mode,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return device;
    });

    return this.serialize(updated);
  }

  // ── HR Admin & Receptionist (office-scoped): Toggle Quick-Scan Mode ────────

  public async setMode(
    actor: AuthUser,
    deviceId: string,
    mode: IotDeviceMode,
    meta: IotRequestMeta,
  ) {
    const existing = await prisma.iotDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
    });
    if (!existing) {
      throw new AppError(404, 'Perangkat IoT tidak ditemukan.');
    }

    this.assertOfficeScope(actor, existing.officeLocationId);

    const updated = await prisma.$transaction(async (tx) => {
      const device = await tx.iotDevice.update({
        where: { id: existing.id },
        data: { mode },
        include: this.deviceInclude,
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'IOT_DEVICE',
        action: 'SET_MODE',
        tableName: 'iot_devices',
        recordId: device.id,
        oldData: { mode: existing.mode },
        newData: { mode: device.mode },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return device;
    });

    return this.serialize(updated);
  }

  // ── HR Admin: Rotate X-API-Key ─────────────────────────────────────────────

  public async rotateApiKey(actor: AuthUser, deviceId: string, meta: IotRequestMeta) {
    const existing = await prisma.iotDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
    });
    if (!existing) {
      throw new AppError(404, 'Perangkat IoT tidak ditemukan.');
    }

    const key = generateIotApiKey();

    const updated = await prisma.$transaction(async (tx) => {
      const device = await tx.iotDevice.update({
        where: { id: existing.id },
        data: {
          apiKeyHash: key.hash,
          apiKeyPrefix: key.prefix,
          pendingApiKeyToken: null,
          pendingApiKeyExpiresAt: null,
          ...(existing.provisioningStatus === IotProvisioningStatus.CLAIMED
            ? { provisioningStatus: IotProvisioningStatus.ACTIVE }
            : {}),
        },
        include: this.deviceInclude,
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'IOT_DEVICE',
        action: 'ROTATE_API_KEY',
        tableName: 'iot_devices',
        recordId: device.id,
        oldData: { apiKeyPrefix: existing.apiKeyPrefix },
        newData: { apiKeyPrefix: device.apiKeyPrefix },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return device;
    });

    return {
      device: this.serialize(updated),
      apiKey: key.rawKey,
    };
  }

  // ── HR Admin & Receptionist (office-scoped): Quick-Scan Latest Scan ────────

  public async getLatestEnrollmentScan(actor: AuthUser, deviceId: string, windowSeconds = 60) {
    const device = await prisma.iotDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
      select: { id: true, deviceCode: true, name: true, mode: true, officeLocationId: true },
    });
    if (!device) {
      throw new AppError(404, 'Perangkat IoT tidak ditemukan.');
    }

    this.assertOfficeScope(actor, device.officeLocationId);

    const clampedWindow = Math.min(300, Math.max(5, Number(windowSeconds) || 60));
    const since = new Date(Date.now() - clampedWindow * 1000);

    const log = await prisma.iotAttendanceLog.findFirst({
      where: {
        deviceId: device.id,
        action: IotAttendanceAction.ENROLL_SCAN,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!log?.scannedUid) {
      return {
        deviceId: device.id,
        deviceCode: device.deviceCode,
        mode: device.mode,
        windowSeconds: clampedWindow,
        scan: null,
      };
    }

    const existingCard = await prisma.rfidCard.findFirst({
      where: { uid: log.scannedUid, deletedAt: null },
      include: {
        internProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    return {
      deviceId: device.id,
      deviceCode: device.deviceCode,
      mode: device.mode,
      windowSeconds: clampedWindow,
      scan: {
        logId: log.id,
        uid: log.scannedUid,
        scannedAt: log.createdAt,
        alreadyRegistered: Boolean(existingCard),
        existingCard: existingCard
          ? {
              id: existingCard.id,
              uid: existingCard.uid,
              status: existingCard.status,
              label: existingCard.label,
              internProfileId: existingCard.internProfileId,
              internName: existingCard.internProfile?.user?.fullName ?? null,
            }
          : null,
      },
    };
  }

  // ── HR Admin: Soft Delete Device ───────────────────────────────────────────

  public async remove(actor: AuthUser, deviceId: string, meta: IotRequestMeta) {
    const existing = await prisma.iotDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
    });
    if (!existing) {
      throw new AppError(404, 'Perangkat IoT tidak ditemukan.');
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.iotDevice.update({
        where: { id: existing.id },
        data: {
          deletedAt: now,
          isActive: false,
          provisioningStatus: IotProvisioningStatus.REVOKED,
          pendingApiKeyToken: null,
          pendingApiKeyExpiresAt: null,
        },
      });

      await createAuditLog(tx, {
        userId: actor.id,
        module: 'IOT_DEVICE',
        action: 'DELETE',
        tableName: 'iot_devices',
        recordId: existing.id,
        oldData: {
          deviceCode: existing.deviceCode,
          name: existing.name,
          officeLocationId: existing.officeLocationId,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    });

    return { id: existing.id, deletedAt: now };
  }
}

export default new IotDeviceService();
