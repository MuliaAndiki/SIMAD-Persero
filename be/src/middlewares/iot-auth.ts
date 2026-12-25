import type { AppContext } from '@/contex';
import { stringifyJson } from '@/http';
import {
  IotAttendanceAction,
  IotAttendanceResult,
  IotProvisioningStatus,
  IotReasonCode,
} from '@/types/iot.types';
import {
  hashIotApiKey,
  normalizeRfidUid,
  resolveIotDeviceFeedback,
  verifyIotApiKey,
} from '@/utils/iot.util';
import { getLogger } from '@/utils/logger';
import prisma from '../../prisma/client';

/** Ekstrak alamat IP klien (mendukung reverse proxy Render/Cloudflare/Nginx). */
export function extractIotClientIp(c: AppContext): string | null {
  const cfIp = c.request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const forwarded = c.request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  return c.server?.requestIP(c.request)?.address ?? null;
}

function jsonIotError(
  c: AppContext,
  httpStatus: number,
  reasonCode: IotReasonCode,
  message: string,
): Response {
  const payload = {
    status: httpStatus,
    success: false,
    result: IotAttendanceResult.REJECTED,
    reasonCode,
    message,
    feedback: resolveIotDeviceFeedback(reasonCode),
  };

  if (c.json) {
    return c.json(payload, httpStatus);
  }

  return new Response(stringifyJson(payload), {
    status: httpStatus,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function recordAuthFailure(input: {
  startedAt: number;
  deviceId?: string | null;
  deviceCodeRaw?: string | null;
  scannedUid?: string | null;
  reasonCode: IotReasonCode;
  httpStatus: number;
  ipAddress: string | null;
  message: string;
}): Promise<void> {
  const responseTimeMs = Math.max(1, Math.round(performance.now() - input.startedAt));
  try {
    if (typeof prisma?.iotAttendanceLog?.create === 'function') {
      await prisma.iotAttendanceLog.create({
        data: {
          deviceId: input.deviceId ?? null,
          deviceCodeRaw: input.deviceCodeRaw ?? null,
          scannedUid: input.scannedUid ?? null,
          action: IotAttendanceAction.REJECTED,
          result: IotAttendanceResult.REJECTED,
          reasonCode: input.reasonCode,
          httpStatus: input.httpStatus,
          responseTimeMs,
          ipAddress: input.ipAddress,
          message: input.message,
        },
      });
    }
  } catch (err) {
    getLogger().warn(
      { err, reasonCode: input.reasonCode },
      '[iot-auth] Gagal mencatat log penolakan autentikasi perangkat IoT',
    );
  }
}

/**
 * Middleware autentikasi perangkat IoT ESP32-S3 berbasis `X-API-Key` per-perangkat (KNF-02).
 *
 * Validasi berjenjang:
 * 1. Header `X-API-Key` wajib ada (`401 MISSING_API_KEY`).
 * 2. Hash SHA-256 dicocokkan dengan `iot_devices.api_key_hash` & diverifikasi konstan-waktu
 *    via `timingSafeEqual` (`401 INVALID_API_KEY`).
 * 3. Jika header `X-Device-Code` atau `body.deviceCode` dikirim, nilainya wajib cocok dengan
 *    `device.deviceCode` pemilik API key (anti-spoofing, `401 INVALID_API_KEY`).
 * 4. Status provisioning wajib `ACTIVE` (`403 DEVICE_NOT_CLAIMED`).
 * 5. Status perangkat wajib aktif (`isActive === true`, `403 DEVICE_INACTIVE`).
 */
export const verifyIotDevice = () => ({
  async beforeHandle(c: AppContext) {
    const startedAt = performance.now();
    const ipAddress = extractIotClientIp(c);
    const rawKey = c.request.headers.get('x-api-key')?.trim() ?? '';

    const bodyObj =
      c.body && typeof c.body === 'object' ? (c.body as Record<string, unknown>) : undefined;
    const headerDeviceCode = c.request.headers.get('x-device-code')?.trim();
    const bodyDeviceCode =
      typeof bodyObj?.deviceCode === 'string' ? bodyObj.deviceCode.trim() : undefined;
    const claimedDeviceCode = headerDeviceCode || bodyDeviceCode || null;

    const rawUid = typeof bodyObj?.uid === 'string' ? bodyObj.uid.trim() : null;
    const scannedUid = rawUid ? (normalizeRfidUid(rawUid) ?? rawUid.slice(0, 64)) : null;

    if (!rawKey) {
      const message = 'Header X-API-Key perangkat IoT tidak ditemukan.';
      await recordAuthFailure({
        startedAt,
        deviceCodeRaw: claimedDeviceCode,
        scannedUid,
        reasonCode: IotReasonCode.MISSING_API_KEY,
        httpStatus: 401,
        ipAddress,
        message,
      });
      return jsonIotError(c, 401, IotReasonCode.MISSING_API_KEY, message);
    }

    try {
      const keyHash = hashIotApiKey(rawKey);
      const device = await prisma.iotDevice.findFirst({
        where: {
          apiKeyHash: keyHash,
          deletedAt: null,
        },
        include: {
          officeLocation: {
            select: { id: true, name: true },
          },
        },
      });

      if (!device || !verifyIotApiKey(rawKey, device.apiKeyHash)) {
        const message = 'Kredensial X-API-Key perangkat IoT tidak valid.';
        await recordAuthFailure({
          startedAt,
          deviceCodeRaw: claimedDeviceCode,
          scannedUid,
          reasonCode: IotReasonCode.INVALID_API_KEY,
          httpStatus: 401,
          ipAddress,
          message,
        });
        return jsonIotError(c, 401, IotReasonCode.INVALID_API_KEY, message);
      }

      if (
        claimedDeviceCode &&
        device.deviceCode &&
        claimedDeviceCode.toUpperCase() !== device.deviceCode.toUpperCase()
      ) {
        const message = 'Kode perangkat (deviceCode) tidak sesuai dengan kredensial X-API-Key.';
        await recordAuthFailure({
          startedAt,
          deviceId: device.id,
          deviceCodeRaw: claimedDeviceCode,
          scannedUid,
          reasonCode: IotReasonCode.INVALID_API_KEY,
          httpStatus: 401,
          ipAddress,
          message,
        });
        return jsonIotError(c, 401, IotReasonCode.INVALID_API_KEY, message);
      }

      if (device.provisioningStatus !== IotProvisioningStatus.ACTIVE) {
        const message =
          'Perangkat IoT belum menyelesaikan proses klaim/aktivasi (provisioning belum ACTIVE).';
        await recordAuthFailure({
          startedAt,
          deviceId: device.id,
          deviceCodeRaw: claimedDeviceCode ?? device.deviceCode,
          scannedUid,
          reasonCode: IotReasonCode.DEVICE_NOT_CLAIMED,
          httpStatus: 403,
          ipAddress,
          message,
        });
        return jsonIotError(c, 403, IotReasonCode.DEVICE_NOT_CLAIMED, message);
      }

      if (!device.isActive) {
        const message = 'Perangkat IoT sedang dinonaktifkan oleh HR Admin.';
        await recordAuthFailure({
          startedAt,
          deviceId: device.id,
          deviceCodeRaw: claimedDeviceCode ?? device.deviceCode,
          scannedUid,
          reasonCode: IotReasonCode.DEVICE_INACTIVE,
          httpStatus: 403,
          ipAddress,
          message,
        });
        return jsonIotError(c, 403, IotReasonCode.DEVICE_INACTIVE, message);
      }

      c.iotDevice = {
        id: device.id,
        deviceCode: device.deviceCode,
        chipId: device.chipId,
        name: device.name,
        officeLocationId: device.officeLocationId,
        officeName: device.officeLocation?.name ?? null,
        provisioningStatus: device.provisioningStatus,
        mode: device.mode,
        isActive: device.isActive,
        firmwareVersion: device.firmwareVersion,
      };
    } catch (error) {
      getLogger().error({ err: error }, '[iot-auth] Gagal memverifikasi perangkat IoT');
      return jsonIotError(
        c,
        503,
        IotReasonCode.DEVICE_NOT_FOUND,
        'Gagal memverifikasi kredensial perangkat IoT. Silakan coba lagi.',
      );
    }
  },
});
