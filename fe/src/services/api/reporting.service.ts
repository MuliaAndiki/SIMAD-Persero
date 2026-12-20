import { Api } from '@/api/api-entry';
import type { TResponse } from '@/api/types/response.types';
import { REPORTING_ENDPOINTS } from '@/configs/endpoints/reporting.endpoints';
import type {
  AttendanceReportRow,
  CertificateReportQuery,
  CertificateReportRow,
  DashboardReportData,
  InternshipReportQuery,
  InternshipReportRow,
  ReportingQuery,
} from '@/types/api/reporting.types';
import { downloadExcelFromResponse } from '@/utils/excel-download';
import { buildQueryString } from '@/utils/query-string';
import { toServiceResponse } from '@/utils/service-response';

/**
 * Service modul Reporting — 4 method, satu method per endpoint backend
 * (be/src/routes/reportingRoutes.ts).
 *
 * Semua method menggunakan `Api().client` (dieksekusi di browser).
 */
const { client } = Api();

class ReportingService {
  /**
   * GET /reports/attendance
   * Mengambil laporan kehadiran (HR_ADMIN).
   */
  public async Attendance(query?: ReportingQuery): Promise<TResponse<AttendanceReportRow[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<AttendanceReportRow[]>(
      `${REPORTING_ENDPOINTS.ATTENDANCE}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Laporan kehadiran berhasil dimuat',
    });
  }

  /**
   * GET /reports/internships
   * Mengambil laporan peserta magang (HR_ADMIN).
   */
  public async Internships(
    query?: InternshipReportQuery,
  ): Promise<TResponse<InternshipReportRow[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<InternshipReportRow[]>(
      `${REPORTING_ENDPOINTS.INTERNSHIPS}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Laporan magang berhasil dimuat',
    });
  }

  /** GET /reports/internships/export — Unduh Excel laporan peserta magang terfilter. */
  public async DownloadInternshipsExcel(query?: InternshipReportQuery): Promise<void> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const response = await client.DownloadResponse(
      `${REPORTING_ENDPOINTS.INTERNSHIPS_EXPORT}${qs}`,
    );
    await downloadExcelFromResponse(response, `SIMAD-Laporan-Peserta-${Date.now()}.xlsx`);
  }

  /**
   * GET /reports/certificates
   * Mengambil laporan sertifikat (HR_ADMIN).
   */
  public async Certificates(
    query?: CertificateReportQuery,
  ): Promise<TResponse<CertificateReportRow[]>> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const res = await client.GetResponse<CertificateReportRow[]>(
      `${REPORTING_ENDPOINTS.CERTIFICATES}${qs}`,
    );
    return toServiceResponse(res, {
      message: 'Laporan sertifikat berhasil dimuat',
    });
  }

  /** GET /reports/certificates/export — Unduh Excel laporan sertifikat terfilter. */
  public async DownloadCertificatesExcel(query?: CertificateReportQuery): Promise<void> {
    const qs = buildQueryString(query as Record<string, string | number | boolean>);
    const response = await client.DownloadResponse(
      `${REPORTING_ENDPOINTS.CERTIFICATES_EXPORT}${qs}`,
    );
    await downloadExcelFromResponse(response, `SIMAD-Laporan-Sertifikat-${Date.now()}.xlsx`);
  }

  /**
   * GET /reports/dashboard
   * Mengambil laporan ringkasan dashboard (HR_ADMIN).
   */
  public async Dashboard(): Promise<TResponse<DashboardReportData>> {
    const res = await client.GetResponse<DashboardReportData>(REPORTING_ENDPOINTS.DASHBOARD);
    return toServiceResponse(res, {
      message: 'Laporan dashboard berhasil dimuat',
    });
  }
}

export default new ReportingService();
