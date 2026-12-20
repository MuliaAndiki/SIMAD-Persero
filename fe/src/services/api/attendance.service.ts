import { Api } from '@/api/api-entry';
import { createIdempotencyHeaders } from '@/api/client/client-http';
import type { TResponse } from '@/api/types/response.types';
import { ATTENDANCE_ENDPOINTS } from '@/configs/endpoints/attendance.endpoints';
import type {
  AttendanceDetailResponse,
  AttendanceExportQuery,
  AttendanceExportRow,
  AttendanceHistoryQuery,
  AttendanceParams,
  AttendanceQuery,
  AttendanceResponse,
  AttendanceSummaryResponse,
  AttendanceSupervisorRow,
  CheckInBody,
  CheckOutBody,
  OverrideAttendanceBody,
  OverrideAttendanceResponse,
  SupervisorAttendanceQuery,
} from '@/types/api/attendance.types';
import { downloadExcelFromResponse } from '@/utils/excel-download';
import { buildQueryString } from '@/utils/query-string';
import { toServiceResponse } from '@/utils/service-response';

/**
 * Service modul Attendance — 10 method, satu method per endpoint backend
 * (be/src/routes/attendanceRoutes.ts).
 *
 * Semua method menggunakan `Api().client` (dieksekusi di browser).
 */
const { client } = Api();

class AttendanceService {
  /**
   * POST /attendance/check-in
   * Check-in kehadiran (INTERN).
   */
  public async CheckIn(
    body: Pick<CheckInBody, 'latitude' | 'longitude' | 'accuracy' | 'deviceId' | 'fakeGpsDetected'>,
  ): Promise<TResponse<AttendanceResponse>> {
    const res = await client.PostResponse<AttendanceResponse>(
      ATTENDANCE_ENDPOINTS.CHECK_IN,
      body,
      createIdempotencyHeaders(),
    );
    return toServiceResponse(res, {
      message: 'Masuk berhasil',
      statusCode: 201,
    });
  }

  /**
   * POST /attendance/check-out
   * Check-out kehadiran (INTERN).
   */
  public async CheckOut(
    body: Pick<CheckOutBody, 'latitude' | 'longitude' | 'accuracy'>,
  ): Promise<TResponse<AttendanceResponse>> {
    const res = await client.PostResponse<AttendanceResponse>(
      ATTENDANCE_ENDPOINTS.CHECK_OUT,
      body,
      createIdempotencyHeaders(),
    );
    return toServiceResponse(res, { message: 'Pulang berhasil' });
  }

  /**
   * GET /attendance/me
   * Mengambil riwayat kehadiran sendiri (INTERN).
   */
  public async My(query?: AttendanceQuery): Promise<TResponse<AttendanceResponse[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<AttendanceResponse[]>(`${ATTENDANCE_ENDPOINTS.MY}${qs}`);
    return toServiceResponse(res, {
      message: 'Riwayat kehadiran berhasil dimuat',
    });
  }

  /**
   * GET /attendance/today
   * Mengambil data kehadiran hari ini (INTERN).
   */
  public async Today(): Promise<TResponse<AttendanceResponse>> {
    const res = await client.GetResponse<AttendanceResponse>(ATTENDANCE_ENDPOINTS.TODAY);
    return toServiceResponse(res, {
      message: 'Kehadiran hari ini berhasil dimuat',
    });
  }

  /**
   * GET /attendance/summary
   * Mengambil ringkasan kehadiran bulanan (INTERN).
   */
  public async Summary(query?: AttendanceQuery): Promise<TResponse<AttendanceSummaryResponse>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<AttendanceSummaryResponse>(
      `${ATTENDANCE_ENDPOINTS.SUMMARY}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Ringkasan kehadiran berhasil dimuat',
    });
  }

  /**
   * GET /attendance/supervisor
   * Mengambil dashboard kehadiran supervisor (SUPERVISOR).
   */
  public async Supervisor(
    query?: SupervisorAttendanceQuery,
  ): Promise<TResponse<AttendanceSupervisorRow[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<AttendanceSupervisorRow[]>(
      `${ATTENDANCE_ENDPOINTS.SUPERVISOR}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Dasbor mentor berhasil dimuat',
    });
  }

  /**
   * GET /attendance/history
   * Mengambil riwayat kehadiran semua peserta (HR_ADMIN).
   */
  public async History(query?: AttendanceHistoryQuery): Promise<TResponse<AttendanceResponse[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<AttendanceResponse[]>(
      `${ATTENDANCE_ENDPOINTS.HISTORY}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Riwayat kehadiran berhasil dimuat',
    });
  }

  /**
   * GET /attendance/export
   * Mengekspor data kehadiran (HR_ADMIN, SUPERVISOR, INTERN).
   */
  public async Export(query?: AttendanceExportQuery): Promise<TResponse<AttendanceExportRow[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<AttendanceExportRow[]>(
      `${ATTENDANCE_ENDPOINTS.EXPORT}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Data kehadiran berhasil diekspor',
    });
  }

  /**
   * GET /attendance/export (Blob/Buffer)
   * Mengekspor data kehadiran dan mengunduhnya sebagai Excel.
   */
  public async DownloadExcel(query?: AttendanceExportQuery): Promise<void> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const response = await client.DownloadResponse(`${ATTENDANCE_ENDPOINTS.EXPORT}${qs}`);
    await downloadExcelFromResponse(response, `attendance_export_${Date.now()}.xlsx`);
  }

  /**
   * GET /attendance/:attendanceId
   * Mengambil detail kehadiran (HR_ADMIN, SUPERVISOR).
   */
  public async Detail(
    params: Pick<AttendanceParams, 'attendanceId'>,
  ): Promise<TResponse<AttendanceDetailResponse>> {
    const res = await client.GetResponse<AttendanceDetailResponse>(
      ATTENDANCE_ENDPOINTS.DETAIL(params.attendanceId),
    );
    return toServiceResponse(res, {
      message: 'Detail kehadiran berhasil dimuat',
    });
  }

  /**
   * PATCH /attendance/:attendanceId/override
   * Override status kehadiran (SUPERVISOR).
   */
  public async Override(
    params: Pick<AttendanceParams, 'attendanceId'>,
    body: Pick<OverrideAttendanceBody, 'type' | 'time' | 'reason'>,
  ): Promise<TResponse<OverrideAttendanceResponse>> {
    const res = await client.PatchResponse<OverrideAttendanceResponse>(
      ATTENDANCE_ENDPOINTS.OVERRIDE(params.attendanceId),
      body,
    );
    return toServiceResponse(res, {
      message: 'Status kehadiran berhasil di-override',
    });
  }
}

export default new AttendanceService();
