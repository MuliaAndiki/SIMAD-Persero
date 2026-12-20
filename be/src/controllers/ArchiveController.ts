import type { AppContext } from '@/contex';
import { HttpResponse, handleAppError } from '@/http';
import archiveService from '@/services/archive.service';
import type { ArchiveListQuery } from '@/types/archive.types';
import { buildExcelDownloadResponse, buildExcelFilename } from '@/utils/excel-export.util';

class ArchiveController {
  private handleError(c: AppContext, error: unknown) {
    return handleAppError(c, error);
  }

  // GET /archives/summary
  public async summary(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as ArchiveListQuery;
      const data = await archiveService.getAnalyticsSummary(query);
      return HttpResponse(c).ok(data, undefined, 'Statistik arsip & alumni berhasil dimuat');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /archives/alumni
  public async listAlumni(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as ArchiveListQuery;
      const result = await archiveService.listAlumniResumes(query);
      return HttpResponse(c).ok(
        result.data,
        result.meta,
        'Daftar resume alumni magang berhasil dimuat',
      );
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /archives/alumni/export
  public async exportAlumni(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as ArchiveListQuery;
      const buffer = await archiveService.exportAlumniWorkbook(query);
      const scopeMap: Record<string, string> = {
        ARCHIVED: 'Diarsipkan',
        ELIGIBLE_CRON: 'Siap-Arsip',
        CERTIFICATE_GENERATED: 'Sertifikat-Terbit',
        COMPLETED: 'Selesai',
      };
      const scopeSlug = query.status ? scopeMap[query.status] : 'Semua';
      const filename = buildExcelFilename('SIMAD-Arsip-Alumni', scopeSlug);
      return buildExcelDownloadResponse(buffer, filename);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /archives/preview
  public async preview(c: AppContext) {
    try {
      const data = await archiveService.previewEligibleArchives();
      return HttpResponse(c).ok(
        data,
        undefined,
        `Ditemukan ${data.readyCount} alumni siap diarsipkan (${data.skippedPendingEvaluationCount} menunggu evaluasi final).`,
      );
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // POST /archives/run
  public async runBatch(c: AppContext) {
    try {
      const body = (c.body ?? {}) as { internshipId?: string; limit?: number };
      const data = await archiveService.runAutoArchiveJob(new Date(), {
        actorUserId: c.user!.id,
        trigger: body?.internshipId ? 'MANUAL_HR' : 'CRON_60D',
        limit: body?.limit,
        internshipId: body?.internshipId,
      });
      return HttpResponse(c).ok(
        data,
        undefined,
        `Proses arsip selesai: ${data.archivedCount} peserta diarsipkan, ${data.purgedAttendanceRows} baris absensi dan ${data.purgedFileCount} file lampiran lama diringkas.`,
      );
    } catch (error) {
      return this.handleError(c, error);
    }
  }
}

export default new ArchiveController();
