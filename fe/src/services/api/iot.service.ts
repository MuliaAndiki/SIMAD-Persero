import { Api } from '@/api/api-entry';
import type { TResponse } from '@/api/types/response.types';
import { IOT_ENDPOINTS } from '@/configs/endpoints/iot.endpoints';
import type {
  ClaimIotDeviceBody,
  CreateIotDeviceBody,
  CreateRfidCardBody,
  IotAttendanceLogDto,
  IotAttendanceLogQuery,
  IotDeviceClaimResponse,
  IotDeviceCreateResponse,
  IotDeviceDetailDto,
  IotDeviceDto,
  IotDeviceParams,
  IotDeviceQuery,
  IotDeviceRotateKeyResponse,
  IotLatestScanResponse,
  RevokeRfidCardBody,
  RfidCardDto,
  RfidCardParams,
  RfidCardQuery,
  ToggleIotDeviceModeBody,
  UpdateIotDeviceBody,
  UpdateRfidCardBody,
} from '@/types/api/iot.types';
import { buildQueryString } from '@/utils/query-string';
import { toServiceResponse } from '@/utils/service-response';

/**
 * Service modul IoT RFID — 15 method memetakan 1:1 endpoint pada
 * be/src/routes/iotAdminRoutes.ts (/api/v1/iot/*).
 */
const { client } = Api();

class IotService {
  /** GET /iot/devices */
  public async ListDevices(query?: IotDeviceQuery): Promise<TResponse<IotDeviceDto[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<IotDeviceDto[]>(`${IOT_ENDPOINTS.DEVICES}${qs}`);
    return toServiceResponse(res, {
      message: 'Daftar perangkat IoT berhasil dimuat',
    });
  }

  /** GET /iot/devices/:deviceId */
  public async DeviceDetail(
    params: Pick<IotDeviceParams, 'deviceId'>,
  ): Promise<TResponse<IotDeviceDetailDto>> {
    const res = await client.GetResponse<IotDeviceDetailDto>(
      IOT_ENDPOINTS.DEVICE_DETAIL(params.deviceId),
    );
    return toServiceResponse(res, {
      message: 'Detail perangkat IoT berhasil dimuat',
    });
  }

  /** POST /iot/devices */
  public async CreateDevice(
    body: CreateIotDeviceBody,
  ): Promise<TResponse<IotDeviceCreateResponse>> {
    const res = await client.PostResponse<IotDeviceCreateResponse>(IOT_ENDPOINTS.DEVICES, body);
    return toServiceResponse(res, {
      message: 'Perangkat IoT berhasil didaftarkan',
      statusCode: 201,
    });
  }

  /** POST /iot/devices/:deviceId/claim */
  public async ClaimDevice(
    params: Pick<IotDeviceParams, 'deviceId'>,
    body: ClaimIotDeviceBody,
  ): Promise<TResponse<IotDeviceClaimResponse>> {
    const res = await client.PostResponse<IotDeviceClaimResponse>(
      IOT_ENDPOINTS.DEVICE_CLAIM(params.deviceId),
      body,
    );
    return toServiceResponse(res, {
      message: 'Perangkat IoT berhasil diklaim',
    });
  }

  /** PATCH /iot/devices/:deviceId */
  public async UpdateDevice(
    params: Pick<IotDeviceParams, 'deviceId'>,
    body: UpdateIotDeviceBody,
  ): Promise<TResponse<IotDeviceDto>> {
    const res = await client.PatchResponse<IotDeviceDto>(
      IOT_ENDPOINTS.DEVICE_DETAIL(params.deviceId),
      body,
    );
    return toServiceResponse(res, {
      message: 'Data perangkat IoT berhasil diperbarui',
    });
  }

  /** PATCH /iot/devices/:deviceId/mode */
  public async ToggleDeviceMode(
    params: Pick<IotDeviceParams, 'deviceId'>,
    body: ToggleIotDeviceModeBody,
  ): Promise<TResponse<IotDeviceDto>> {
    const res = await client.PatchResponse<IotDeviceDto>(
      IOT_ENDPOINTS.DEVICE_MODE(params.deviceId),
      body,
    );
    return toServiceResponse(res, {
      message: 'Mode perangkat IoT berhasil diubah',
    });
  }

  /** POST /iot/devices/:deviceId/rotate-key */
  public async RotateDeviceKey(
    params: Pick<IotDeviceParams, 'deviceId'>,
  ): Promise<TResponse<IotDeviceRotateKeyResponse>> {
    const res = await client.PostResponse<IotDeviceRotateKeyResponse>(
      IOT_ENDPOINTS.DEVICE_ROTATE_KEY(params.deviceId),
      {},
    );
    return toServiceResponse(res, {
      message: 'API Key perangkat berhasil dirotasi',
    });
  }

  /** GET /iot/devices/:deviceId/latest-scan */
  public async LatestScan(
    params: Pick<IotDeviceParams, 'deviceId'>,
    query?: { windowSeconds?: number },
  ): Promise<TResponse<IotLatestScanResponse>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<IotLatestScanResponse>(
      `${IOT_ENDPOINTS.DEVICE_LATEST_SCAN(params.deviceId)}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Status scan terbaru perangkat berhasil dimuat',
    });
  }

  /** DELETE /iot/devices/:deviceId */
  public async DeleteDevice(params: Pick<IotDeviceParams, 'deviceId'>): Promise<TResponse<null>> {
    const res = await client.DeleteResponse<null>(IOT_ENDPOINTS.DEVICE_DETAIL(params.deviceId));
    return toServiceResponse(res, {
      message: 'Perangkat IoT berhasil dihapus',
    });
  }

  /** GET /iot/cards */
  public async ListCards(query?: RfidCardQuery): Promise<TResponse<RfidCardDto[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<RfidCardDto[]>(`${IOT_ENDPOINTS.CARDS}${qs}`);
    return toServiceResponse(res, {
      message: 'Daftar kartu RFID berhasil dimuat',
    });
  }

  /** POST /iot/cards */
  public async CreateCard(body: CreateRfidCardBody): Promise<TResponse<RfidCardDto>> {
    const res = await client.PostResponse<RfidCardDto>(IOT_ENDPOINTS.CARDS, body);
    return toServiceResponse(res, {
      message: 'Kartu RFID berhasil didaftarkan',
      statusCode: 201,
    });
  }

  /** PATCH /iot/cards/:cardId */
  public async UpdateCard(
    params: Pick<RfidCardParams, 'cardId'>,
    body: UpdateRfidCardBody,
  ): Promise<TResponse<RfidCardDto>> {
    const res = await client.PatchResponse<RfidCardDto>(
      IOT_ENDPOINTS.CARD_DETAIL(params.cardId),
      body,
    );
    return toServiceResponse(res, {
      message: 'Kartu RFID berhasil diperbarui',
    });
  }

  /** POST /iot/cards/:cardId/revoke */
  public async RevokeCard(
    params: Pick<RfidCardParams, 'cardId'>,
    body: RevokeRfidCardBody,
  ): Promise<TResponse<RfidCardDto>> {
    const res = await client.PostResponse<RfidCardDto>(
      IOT_ENDPOINTS.CARD_REVOKE(params.cardId),
      body,
    );
    return toServiceResponse(res, {
      message: 'Kartu RFID berhasil dicabut/diblokir',
    });
  }

  /** DELETE /iot/cards/:cardId */
  public async DeleteCard(params: Pick<RfidCardParams, 'cardId'>): Promise<TResponse<null>> {
    const res = await client.DeleteResponse<null>(IOT_ENDPOINTS.CARD_DETAIL(params.cardId));
    return toServiceResponse(res, {
      message: 'Kartu RFID berhasil dihapus',
    });
  }

  /** GET /iot/logs (membawa meta.summary: IotReliabilitySummary) */
  public async ListLogs(query?: IotAttendanceLogQuery): Promise<TResponse<IotAttendanceLogDto[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<IotAttendanceLogDto[]>(`${IOT_ENDPOINTS.LOGS}${qs}`);
    return toServiceResponse(res, {
      message: 'Log aktivitas & keandalan IoT berhasil dimuat',
    });
  }
}

export default new IotService();
