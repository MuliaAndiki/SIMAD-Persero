import type { AppContext } from '@/contex';
import IotController from '@/controllers/IotController';
import {
  ClaimIotDeviceDto,
  CreateIotDeviceDto,
  CreateRfidCardDto,
  IotDeviceParamsDto,
  IotDeviceQueryDto,
  IotLatestScanQueryDto,
  IotLogQueryDto,
  RevokeRfidCardDto,
  RfidCardParamsDto,
  RfidCardQueryDto,
  ToggleIotDeviceModeDto,
  UpdateIotDeviceDto,
  UpdateRfidCardDto,
} from '@/dtos/iot.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import Elysia from 'elysia';

/**
 * Routes manajemen IoT & RFID pada Web SIMAD (di balik `InternalApiKey` + Bearer JWT + RBAC).
 * Base URL: /iot
 *
 * Matriks RBAC:
 * - CRUD Perangkat, Claim, Rotate Key, Delete : `hr_admin`
 * - Lihat Perangkat, Toggle Quick-Scan Mode, Latest-Scan, CRUD/Revoke Kartu RFID : `hr_admin` (semua kantor), `receptionist` (office-scoped)
 * - Log & Metrik Keandalan IoT : `hr_admin`, `receptionist` (office-scoped), `supervisor` (binaan/kantor)
 */
class IotAdminRouter {
  public iotAdminRouter;

  constructor() {
    this.iotAdminRouter = new Elysia({ prefix: '/iot' });
    this.routes();
  }

  private routes() {
    // ─── Perangkat IoT (/iot/devices) ──────────────────────────────

    // GET /iot/devices (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.get('/devices', (c: AppContext) => IotController.listDevices(c), {
      query: IotDeviceQueryDto,
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'receptionist']).beforeHandle,
      ],
      detail: {
        summary: 'Daftar perangkat IoT RFID',
        description:
          'Mengembalikan daftar perangkat IoT (HR Admin: seluruh kantor; Resepsionis: kantor penempatannya).',
        tags: ['IoT Management'],
      },
    });

    // GET /iot/devices/:deviceId (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.get(
      '/devices/:deviceId',
      (c: AppContext) => IotController.detailDevice(c),
      {
        params: IotDeviceParamsDto,
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'receptionist']).beforeHandle,
        ],
        detail: {
          summary: 'Detail perangkat IoT beserta 10 log terakhir',
          tags: ['IoT Management'],
        },
      },
    );

    // POST /iot/devices (HR_ADMIN)
    this.iotAdminRouter.post('/devices', (c: AppContext) => IotController.createDevice(c), {
      body: CreateIotDeviceDto,
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      detail: {
        summary: 'Registrasi manual perangkat IoT (HR Admin)',
        description: 'Membuat perangkat IoT baru dan menampilkan X-API-Key satu kali.',
        tags: ['IoT Management'],
      },
    });

    // POST /iot/devices/:deviceId/claim (HR_ADMIN)
    this.iotAdminRouter.post(
      '/devices/:deviceId/claim',
      (c: AppContext) => IotController.claimDevice(c),
      {
        params: IotDeviceParamsDto,
        body: ClaimIotDeviceDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Klaim perangkat IoT berstatus PENDING (Gambar 3.8A)',
          tags: ['IoT Management'],
        },
      },
    );

    // PATCH /iot/devices/:deviceId (HR_ADMIN)
    this.iotAdminRouter.patch(
      '/devices/:deviceId',
      (c: AppContext) => IotController.updateDevice(c),
      {
        params: IotDeviceParamsDto,
        body: UpdateIotDeviceDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Perbarui perangkat IoT (nama, kantor, status aktif, mode)',
          tags: ['IoT Management'],
        },
      },
    );

    // PATCH /iot/devices/:deviceId/mode (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.patch(
      '/devices/:deviceId/mode',
      (c: AppContext) => IotController.setDeviceMode(c),
      {
        params: IotDeviceParamsDto,
        body: ToggleIotDeviceModeDto,
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'receptionist']).beforeHandle,
        ],
        detail: {
          summary: 'Ubah mode perangkat IoT (ATTENDANCE <-> ENROLLMENT Quick-Scan)',
          tags: ['IoT Management'],
        },
      },
    );

    // POST /iot/devices/:deviceId/rotate-key (HR_ADMIN)
    this.iotAdminRouter.post(
      '/devices/:deviceId/rotate-key',
      (c: AppContext) => IotController.rotateDeviceApiKey(c),
      {
        params: IotDeviceParamsDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Rotasi X-API-Key perangkat IoT (HR Admin)',
          tags: ['IoT Management'],
        },
      },
    );

    // GET /iot/devices/:deviceId/latest-scan (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.get(
      '/devices/:deviceId/latest-scan',
      (c: AppContext) => IotController.getLatestScan(c),
      {
        params: IotDeviceParamsDto,
        query: IotLatestScanQueryDto,
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'receptionist']).beforeHandle,
        ],
        detail: {
          summary: 'Ambil UID terbaru hasil Quick-Scan mode ENROLLMENT (Gambar 3.8B)',
          tags: ['IoT Management'],
        },
      },
    );

    // DELETE /iot/devices/:deviceId (HR_ADMIN)
    this.iotAdminRouter.delete(
      '/devices/:deviceId',
      (c: AppContext) => IotController.removeDevice(c),
      {
        params: IotDeviceParamsDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Hapus perangkat IoT (soft delete & revoke)',
          tags: ['IoT Management'],
        },
      },
    );

    // ─── Kartu RFID (/iot/cards) ───────────────────────────────────

    // GET /iot/cards (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.get('/cards', (c: AppContext) => IotController.listCards(c), {
      query: RfidCardQueryDto,
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'receptionist']).beforeHandle,
      ],
      detail: {
        summary: 'Daftar kartu RFID',
        tags: ['IoT RFID Cards'],
      },
    });

    // POST /iot/cards (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.post('/cards', (c: AppContext) => IotController.registerCard(c), {
      body: CreateRfidCardDto,
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'receptionist']).beforeHandle,
      ],
      detail: {
        summary: 'Daftarkan & tautkan kartu RFID ke peserta (maks 1 kartu ACTIVE)',
        tags: ['IoT RFID Cards'],
      },
    });

    // PATCH /iot/cards/:cardId (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.patch('/cards/:cardId', (c: AppContext) => IotController.updateCard(c), {
      params: RfidCardParamsDto,
      body: UpdateRfidCardDto,
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'receptionist']).beforeHandle,
      ],
      detail: {
        summary: 'Perbarui label, tautan peserta, atau status kartu RFID',
        tags: ['IoT RFID Cards'],
      },
    });

    // POST /iot/cards/:cardId/revoke (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.post(
      '/cards/:cardId/revoke',
      (c: AppContext) => IotController.revokeCard(c),
      {
        params: RfidCardParamsDto,
        body: RevokeRfidCardDto,
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'receptionist']).beforeHandle,
        ],
        detail: {
          summary: 'Cabut / blokir kartu RFID (REVOKED atau LOST)',
          tags: ['IoT RFID Cards'],
        },
      },
    );

    // DELETE /iot/cards/:cardId (HR_ADMIN, RECEPTIONIST office-scoped)
    this.iotAdminRouter.delete('/cards/:cardId', (c: AppContext) => IotController.removeCard(c), {
      params: RfidCardParamsDto,
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'receptionist']).beforeHandle,
      ],
      detail: {
        summary: 'Hapus kartu RFID (soft delete)',
        tags: ['IoT RFID Cards'],
      },
    });

    // ─── Log & Metrik Keandalan IoT (/iot/logs) ────────────────────

    // GET /iot/logs (HR_ADMIN, RECEPTIONIST, SUPERVISOR)
    this.iotAdminRouter.get('/logs', (c: AppContext) => IotController.listLogs(c), {
      query: IotLogQueryDto,
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'receptionist', 'supervisor']).beforeHandle,
      ],
      detail: {
        summary: 'Daftar log tap RFID & ringkasan metrik keandalan (Tabel 3.8)',
        tags: ['IoT Logs'],
      },
    });
  }
}

export default new IotAdminRouter().iotAdminRouter;
