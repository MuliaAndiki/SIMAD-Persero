import type { AppContext } from '@/contex';
import IotController from '@/controllers/IotController';
import { IotAttendanceTapDto, IotHeartbeatDto, IotProvisionPollDto } from '@/dtos/iot.dto';
import { stringifyJson } from '@/http';
import { verifyIotDevice } from '@/middlewares/iot-auth';
import { rateLimit } from '@/middlewares/rateLimit';
import Elysia from 'elysia';

/**
 * Gateway Routes khusus perangkat keras ESP32-S3.
 * Base URL: /api/v1/iot
 *
 * Dipasang langsung di `src/app.ts` (di luar middleware `InternalApiKey` web)
 * agar firmware ESP32-S3 TIDAK perlu menyimpan `INTERNAL_API_SECRET` global web,
 * melainkan sepenuhnya memakai kredensial per-perangkat `X-API-Key` (KNF-02).
 */
class IotGatewayRouter {
  public iotGatewayRouter;

  constructor() {
    this.iotGatewayRouter = new Elysia({ prefix: '/api/v1/iot' }).derive(() => ({
      json(data: unknown, status = 200) {
        return new Response(stringifyJson(data), {
          status,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    }));
    this.routes();
  }

  private routes() {
    // ─── Provisioning & Monitoring Perangkat ESP32-S3 ──────────────

    // POST /api/v1/iot/provision/poll (ESP32-S3 Self-Provisioning Gambar 3.8A)
    this.iotGatewayRouter.post(
      '/provision/poll',
      (c: AppContext) => IotController.provisionPoll(c),
      {
        body: IotProvisionPollDto,
        beforeHandle: [
          rateLimit({
            windowMs: 60_000,
            max: 30,
            keyPrefix: 'iot:provision-poll',
            message: 'Terlalu banyak permintaan polling provisioning perangkat IoT.',
          }).beforeHandle,
        ],
        detail: {
          summary: 'Polling self-provisioning / claim ESP32-S3',
          description:
            'Mendaftarkan chipId perangkat baru berstatus PENDING dengan kode klaim 6 karakter, atau menyerahkan X-API-Key sekali-ambil setelah diklaim HR Admin.',
          tags: ['IoT Gateway'],
        },
      },
    );

    // POST /api/v1/iot/heartbeat (ESP32-S3 via X-API-Key)
    this.iotGatewayRouter.post('/heartbeat', (c: AppContext) => IotController.heartbeat(c), {
      body: IotHeartbeatDto,
      beforeHandle: [verifyIotDevice().beforeHandle],
      detail: {
        summary: 'Heartbeat perangkat ESP32-S3',
        description:
          'Memperbarui lastSeenAt, versi firmware, dan IP perangkat serta mengembalikan mode aktif (ATTENDANCE/ENROLLMENT) dan waktu server WIB.',
        tags: ['IoT Gateway'],
      },
    });

    // ─── Tap Presensi & Quick-Scan RFID ────────────────────────────

    // POST /api/v1/iot/attendance/tap (ESP32-S3 via X-API-Key)
    this.iotGatewayRouter.post(
      '/attendance/tap',
      (c: AppContext) => IotController.attendanceTap(c),
      {
        body: IotAttendanceTapDto,
        beforeHandle: [
          verifyIotDevice().beforeHandle,
          rateLimit({
            windowMs: 60_000,
            max: 120,
            keyPrefix: 'iot:attendance-tap',
            keyGenerator: (c) => c.iotDevice?.id ?? 'unknown',
            message: 'Batas trafik perangkat IoT terlampaui. Coba beberapa detik lagi.',
          }).beforeHandle,
        ],
        detail: {
          summary: 'Tap presensi RFID / Quick-Scan dari ESP32-S3',
          description:
            'Memproses tap kartu RFID dengan validasi 9 langkah (Tabel 3.6), Server-Authoritative Timestamp WIB, cooldown tap ganda 60 detik, dan feedback OLED + DFPlayer.',
          tags: ['IoT Gateway'],
        },
      },
    );
  }
}

export default new IotGatewayRouter().iotGatewayRouter;
