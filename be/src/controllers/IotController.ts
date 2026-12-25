import type { AppContext } from '@/contex';
import { HttpResponse, handleAppError, stringifyJson } from '@/http';
import { extractIotClientIp } from '@/middlewares/iot-auth';
import iotAttendanceService from '@/services/iot-attendance.service';
import iotDeviceService from '@/services/iot-device.service';
import rfidCardService from '@/services/rfid-card.service';
import type { AuthUser } from '@/types/auth.types';
import type {
  ClaimIotDeviceBody,
  CreateIotDeviceBody,
  CreateRfidCardBody,
  IotAttendanceLogQuery,
  IotAttendanceTapBody,
  IotDeviceParams,
  IotDeviceQuery,
  IotHeartbeatBody,
  IotProvisionPollBody,
  IotRequestMeta,
  RevokeRfidCardBody,
  RfidCardParams,
  RfidCardQuery,
  ToggleIotDeviceModeBody,
  UpdateIotDeviceBody,
  UpdateRfidCardBody,
} from '@/types/iot.types';

/**
 * Controller tipis modul IoT RFID Hybrid Attendance.
 * Hanya mengekstrak input dari context, mendelegasikan seluruh logika bisnis ke
 * `IotDeviceService`, `RfidCardService`, dan `IotAttendanceService`, lalu
 * mengembalikan respons terstandar.
 */
class IotController {
  private getRequestMeta(c: AppContext): IotRequestMeta {
    return {
      ipAddress: extractIotClientIp(c),
      userAgent: c.request.headers.get('user-agent') ?? null,
    };
  }

  // ── ESP32-S3 Gateway Endpoints ─────────────────────────────────────────────

  // POST /api/v1/iot/provision/poll
  public async provisionPoll(c: AppContext) {
    try {
      const body = c.body as IotProvisionPollBody;
      const data = await iotDeviceService.pollProvision(body, extractIotClientIp(c));
      return HttpResponse(c).ok(data, undefined, data.message);
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // POST /api/v1/iot/heartbeat
  public async heartbeat(c: AppContext) {
    try {
      if (!c.iotDevice) {
        return HttpResponse(c).unauthorized('Perangkat IoT belum terautentikasi.');
      }
      const body = (c.body as IotHeartbeatBody | undefined) ?? undefined;
      const data = await iotDeviceService.heartbeat(c.iotDevice, body, extractIotClientIp(c));
      return HttpResponse(c).ok(data, undefined, 'Heartbeat perangkat diterima.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // POST /api/v1/iot/attendance/tap
  public async attendanceTap(c: AppContext) {
    try {
      if (!c.iotDevice) {
        return HttpResponse(c).unauthorized('Perangkat IoT belum terautentikasi.');
      }
      const body = c.body as IotAttendanceTapBody;
      const result = await iotAttendanceService.processTap(
        c.iotDevice,
        body,
        this.getRequestMeta(c),
      );
      if (c.json) {
        return c.json(result.payload, result.httpStatus);
      }
      return new Response(stringifyJson(result.payload), {
        status: result.httpStatus,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // ── Web Admin / Receptionist: Device Management ────────────────────────────

  // GET /api/v1/iot/devices
  public async listDevices(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const query = c.query as unknown as IotDeviceQuery;
      const result = await iotDeviceService.list(actor, query);
      return HttpResponse(c).ok(result.data, result.meta, 'Daftar perangkat IoT berhasil diambil.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // GET /api/v1/iot/devices/:deviceId
  public async detailDevice(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { deviceId } = c.params as unknown as IotDeviceParams;
      const data = await iotDeviceService.getById(actor, deviceId);
      return HttpResponse(c).ok(data, undefined, 'Detail perangkat IoT berhasil diambil.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // POST /api/v1/iot/devices
  public async createDevice(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const body = c.body as CreateIotDeviceBody;
      const data = await iotDeviceService.createManual(actor, body, this.getRequestMeta(c));
      return HttpResponse(c).created(
        data,
        'Perangkat IoT berhasil didaftarkan. Simpan X-API-Key sekarang karena hanya ditampilkan sekali.',
      );
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // POST /api/v1/iot/devices/:deviceId/claim
  public async claimDevice(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { deviceId } = c.params as unknown as IotDeviceParams;
      const body = c.body as ClaimIotDeviceBody;
      const data = await iotDeviceService.claimPending(
        actor,
        deviceId,
        body,
        this.getRequestMeta(c),
      );
      return HttpResponse(c).ok(data, undefined, data.message);
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // PATCH /api/v1/iot/devices/:deviceId
  public async updateDevice(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { deviceId } = c.params as unknown as IotDeviceParams;
      const body = c.body as UpdateIotDeviceBody;
      const data = await iotDeviceService.update(actor, deviceId, body, this.getRequestMeta(c));
      return HttpResponse(c).ok(data, undefined, 'Perangkat IoT berhasil diperbarui.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // PATCH /api/v1/iot/devices/:deviceId/mode
  public async setDeviceMode(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { deviceId } = c.params as unknown as IotDeviceParams;
      const { mode } = c.body as ToggleIotDeviceModeBody;
      const data = await iotDeviceService.setMode(actor, deviceId, mode, this.getRequestMeta(c));
      return HttpResponse(c).ok(data, undefined, `Mode perangkat diubah ke ${mode}.`);
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // POST /api/v1/iot/devices/:deviceId/rotate-key
  public async rotateDeviceApiKey(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { deviceId } = c.params as unknown as IotDeviceParams;
      const data = await iotDeviceService.rotateApiKey(actor, deviceId, this.getRequestMeta(c));
      return HttpResponse(c).ok(
        data,
        undefined,
        'X-API-Key perangkat berhasil dirotasi. Simpan kredensial baru sekarang.',
      );
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // GET /api/v1/iot/devices/:deviceId/latest-scan
  public async getLatestScan(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { deviceId } = c.params as unknown as IotDeviceParams;
      const windowSeconds = Number((c.query as { windowSeconds?: number })?.windowSeconds) || 60;
      const data = await iotDeviceService.getLatestEnrollmentScan(actor, deviceId, windowSeconds);
      return HttpResponse(c).ok(data, undefined, 'Hasil scan Quick-Scan terbaru berhasil diambil.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // DELETE /api/v1/iot/devices/:deviceId
  public async removeDevice(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { deviceId } = c.params as unknown as IotDeviceParams;
      const data = await iotDeviceService.remove(actor, deviceId, this.getRequestMeta(c));
      return HttpResponse(c).ok(data, undefined, 'Perangkat IoT berhasil dihapus.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // ── Web Admin / Receptionist: RFID Card Management ─────────────────────────

  // GET /api/v1/iot/cards
  public async listCards(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const query = c.query as unknown as RfidCardQuery;
      const result = await rfidCardService.list(actor, query);
      return HttpResponse(c).ok(result.data, result.meta, 'Daftar kartu RFID berhasil diambil.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // POST /api/v1/iot/cards
  public async registerCard(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const body = c.body as CreateRfidCardBody;
      const data = await rfidCardService.register(actor, body, this.getRequestMeta(c));
      return HttpResponse(c).created(data, 'Kartu RFID berhasil didaftarkan.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // PATCH /api/v1/iot/cards/:cardId
  public async updateCard(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { cardId } = c.params as unknown as RfidCardParams;
      const body = c.body as UpdateRfidCardBody;
      const data = await rfidCardService.update(actor, cardId, body, this.getRequestMeta(c));
      return HttpResponse(c).ok(data, undefined, 'Kartu RFID berhasil diperbarui.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // POST /api/v1/iot/cards/:cardId/revoke
  public async revokeCard(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { cardId } = c.params as unknown as RfidCardParams;
      const body = (c.body as RevokeRfidCardBody | undefined) ?? undefined;
      const data = await rfidCardService.revoke(actor, cardId, body, this.getRequestMeta(c));
      return HttpResponse(c).ok(data, undefined, 'Kartu RFID berhasil dicabut/diblokir.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // DELETE /api/v1/iot/cards/:cardId
  public async removeCard(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const { cardId } = c.params as unknown as RfidCardParams;
      const data = await rfidCardService.remove(actor, cardId, this.getRequestMeta(c));
      return HttpResponse(c).ok(data, undefined, 'Kartu RFID berhasil dihapus.');
    } catch (error) {
      return handleAppError(c, error);
    }
  }

  // ── Web Admin / Receptionist / Supervisor: IoT Logs & Reliability Metrics ──

  // GET /api/v1/iot/logs
  public async listLogs(c: AppContext) {
    try {
      const actor = c.user as AuthUser;
      const query = c.query as unknown as IotAttendanceLogQuery;
      const result = await iotAttendanceService.listLogs(actor, query);
      return HttpResponse(c).ok(
        result.data,
        { ...result.meta, summary: result.summary },
        'Log presensi IoT berhasil diambil.',
      );
    } catch (error) {
      return handleAppError(c, error);
    }
  }
}

export default new IotController();
