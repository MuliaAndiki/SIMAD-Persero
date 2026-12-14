import { Api } from '@/api/api-entry';
import { createIdempotencyHeaders } from '@/api/client/client-http';
import type { TResponse } from '@/api/types/response.types';
import { ARCHIVE_ENDPOINTS } from '@/configs/endpoints/archive.endpoints';
import type {
  AlumniResumeRow,
  ArchiveAnalyticsSummary,
  ArchiveBatchResult,
  ArchiveListQuery,
  ArchivePreviewResult,
  RunArchiveBody,
} from '@/types/api/archive.types';
import { buildQueryString } from '@/utils/query-string';
import { toServiceResponse } from '@/utils/service-response';

const { client } = Api();

class ArchiveService {
  public async Summary(query?: ArchiveListQuery): Promise<TResponse<ArchiveAnalyticsSummary>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<ArchiveAnalyticsSummary>(
      `${ARCHIVE_ENDPOINTS.SUMMARY}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Statistik arsip & alumni berhasil dimuat',
    });
  }

  public async AlumniList(query?: ArchiveListQuery): Promise<TResponse<AlumniResumeRow[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<AlumniResumeRow[]>(`${ARCHIVE_ENDPOINTS.ALUMNI}${qs}`);
    return toServiceResponse(res, {
      message: 'Daftar resume alumni berhasil dimuat',
    });
  }

  public async Preview(): Promise<TResponse<ArchivePreviewResult>> {
    const res = await client.GetResponse<ArchivePreviewResult>(ARCHIVE_ENDPOINTS.PREVIEW);
    return toServiceResponse(res, {
      message: 'Pratinjau kandidat arsip berhasil dimuat',
    });
  }

  public async RunBatch(body?: RunArchiveBody): Promise<TResponse<ArchiveBatchResult>> {
    const res = await client.PostResponse<ArchiveBatchResult>(
      ARCHIVE_ENDPOINTS.RUN,
      body ?? {},
      createIdempotencyHeaders(),
    );
    return toServiceResponse(res, {
      message: 'Proses pengarsipan alumni berhasil dijalankan',
    });
  }

  public async ExportExcel(query?: ArchiveListQuery): Promise<Response> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    return client.DownloadResponse(`${ARCHIVE_ENDPOINTS.EXPORT}${qs}`);
  }
}

export default new ArchiveService();
