import type { AppContext } from '@/contex';
import { HttpResponse, handleAppError } from '@/http';
import reportingService from '@/services/reporting.service';
import type {
  CertificateReportQuery,
  InternshipReportQuery,
  ReportingQuery,
} from '@/types/reporting.types';
import { buildExcelDownloadResponse, buildExcelFilename } from '@/utils/excel-export.util';

/**
 * Thin controller modul Reporting.
 * Seluruh logika bisnis didelegasikan ke ReportingService.
 * Sumber aturan: docs/07-api-specification.md §26.
 */
class ReportingController {
  private handleError(c: AppContext, error: unknown) {
    return handleAppError(c, error);
  }

  // GET /reports/attendance
  public async attendanceReport(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as ReportingQuery;
      const result = await reportingService.getAttendanceReport(query);
      return HttpResponse(c).ok(result.data, result.meta);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /reports/internships
  public async internshipReport(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as InternshipReportQuery;
      const data = await reportingService.getInternshipReport(query);
      return HttpResponse(c).ok(data);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /reports/internships/export
  public async exportInternshipReport(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as InternshipReportQuery;
      const buffer = await reportingService.exportInternshipReportWorkbook(query);
      const statusSlug =
        query.status && query.status !== 'ALL' ? query.status.toUpperCase() : 'Semua';
      return buildExcelDownloadResponse(
        buffer,
        buildExcelFilename('SIMAD-Laporan-Peserta', statusSlug),
      );
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /reports/certificates
  public async certificateReport(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as CertificateReportQuery;
      const data = await reportingService.getCertificateReport(query);
      return HttpResponse(c).ok(data);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /reports/certificates/export
  public async exportCertificateReport(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as CertificateReportQuery;
      const buffer = await reportingService.exportCertificateReportWorkbook(query);
      const scopeSlug =
        query.internshipStatus && query.internshipStatus !== 'ALL'
          ? query.internshipStatus
          : query.retentionStatus && query.retentionStatus !== 'ALL'
            ? query.retentionStatus
            : 'Semua';
      return buildExcelDownloadResponse(
        buffer,
        buildExcelFilename('SIMAD-Laporan-Sertifikat', scopeSlug),
      );
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /reports/dashboard
  public async dashboardReport(c: AppContext) {
    try {
      const data = await reportingService.getDashboardReport();
      return HttpResponse(c).ok(data);
    } catch (error) {
      return this.handleError(c, error);
    }
  }
}

export default new ReportingController();
