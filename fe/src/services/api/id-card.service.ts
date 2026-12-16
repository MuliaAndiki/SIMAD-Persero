import { Api } from '@/api/api-entry';
import type { TResponse } from '@/api/types/response.types';
import { ID_CARD_ENDPOINTS } from '@/configs/endpoints/id-card.endpoints';
import type {
  IdCardDispositionMode,
  IdCardLayoutResponse,
  IdCardPrintLayoutMode,
  IdCardSettingResponse,
  MyIdCardResponse,
  SaveIdCardLayoutBody,
  UpsertIdCardSettingBody,
} from '@/types/api/id-card.types';
import { toServiceResponse } from '@/utils/service-response';

const { client } = Api();

class IdCardService {
  /** GET /id-cards/me (INTERN) */
  public async My(): Promise<TResponse<MyIdCardResponse>> {
    const res = await client.GetResponse<MyIdCardResponse>(ID_CARD_ENDPOINTS.MY);
    return toServiceResponse(res, {
      message: 'Data ID Card berhasil dimuat',
    });
  }

  /** GET /id-cards/me/download?layout=card|a4&disposition=attachment|inline (INTERN) */
  public async DownloadMy(
    layout: IdCardPrintLayoutMode = 'card',
    disposition: IdCardDispositionMode = 'attachment',
  ): Promise<Response> {
    return client.DownloadResponse(ID_CARD_ENDPOINTS.DOWNLOAD_MY(layout, disposition));
  }

  /** GET /id-cards/:internshipId/download?layout=card|a4&disposition=attachment|inline (HR_ADMIN, SUPERVISOR) */
  public async DownloadIntern(
    internshipId: string,
    layout: IdCardPrintLayoutMode = 'card',
    disposition: IdCardDispositionMode = 'attachment',
  ): Promise<Response> {
    return client.DownloadResponse(
      ID_CARD_ENDPOINTS.DOWNLOAD_INTERN(internshipId, layout, disposition),
    );
  }

  /** GET /id-card-settings (HR_ADMIN) */
  public async ListSettings(): Promise<TResponse<IdCardSettingResponse[]>> {
    const res = await client.GetResponse<IdCardSettingResponse[]>(ID_CARD_ENDPOINTS.SETTINGS_LIST);
    return toServiceResponse(res, {
      message: 'Daftar pengaturan ID Card berhasil dimuat',
    });
  }

  /** GET /id-card-settings/effective?officeLocationId= (HR_ADMIN) */
  public async GetSetting(
    officeLocationId?: string | null,
  ): Promise<TResponse<IdCardSettingResponse>> {
    const res = await client.GetResponse<IdCardSettingResponse>(
      ID_CARD_ENDPOINTS.SETTINGS_EFFECTIVE(officeLocationId),
    );
    return toServiceResponse(res, {
      message: 'Pengaturan ID Card berhasil dimuat',
    });
  }

  /** PATCH /id-card-settings (HR_ADMIN) */
  public async SaveSetting(
    body: UpsertIdCardSettingBody,
  ): Promise<TResponse<IdCardSettingResponse>> {
    const res = await client.PatchResponse<IdCardSettingResponse>(
      ID_CARD_ENDPOINTS.SETTINGS_UPSERT,
      body,
    );
    return toServiceResponse(res, {
      message: 'Pengaturan ID Card berhasil disimpan',
    });
  }

  /** GET /id-card-settings/layout?officeLocationId= (HR_ADMIN) */
  public async GetLayout(
    officeLocationId?: string | null,
  ): Promise<TResponse<IdCardLayoutResponse>> {
    const res = await client.GetResponse<IdCardLayoutResponse>(
      ID_CARD_ENDPOINTS.LAYOUT_GET(officeLocationId),
    );
    return toServiceResponse(res, {
      message: 'Layout ID Card berhasil dimuat',
    });
  }

  /** PATCH /id-card-settings/layout (HR_ADMIN) */
  public async SaveLayout(body: SaveIdCardLayoutBody): Promise<TResponse<IdCardLayoutResponse>> {
    const res = await client.PatchResponse<IdCardLayoutResponse>(
      ID_CARD_ENDPOINTS.LAYOUT_SAVE,
      body,
    );
    return toServiceResponse(res, {
      message: 'Layout ID Card berhasil disimpan',
    });
  }
}

export default new IdCardService();
