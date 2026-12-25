import { pingDatabase } from '@/config/databases';
import type { AppContext } from '@/contex';
import { HttpResponse } from '@/http';
import archiveService from '@/services/archive.service';
import certificateService from '@/services/certificate.service';
import cleanupService from '@/services/cleanup.service';
import internshipService from '@/services/internship.service';
import { getLogger } from '@/utils/logger';

class CronController {
  /**
   * Ping / Warm-up database to prevent cold starts before executing other cron jobs
   * GET/POST /cron/ping
   */
  public async pingDatabase(c: AppContext) {
    try {
      const result = await pingDatabase();

      return HttpResponse(c).ok(
        {
          database: 'connected',
          latency: `${result.latencyMs}ms`,
          timestamp: new Date().toISOString(),
        },
        undefined,
        `Database warm-up successful (${result.latencyMs}ms)`,
      );
    } catch (error) {
      getLogger().error({ err: error }, '[cron] Database ping failed');
      return HttpResponse(c).serviceUnavailable(
        `Database ping failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  public async PingService(c: AppContext) {
    try {
      return HttpResponse(c).ok('Ping Service');
    } catch (error) {
      getLogger().error({ err: error }, '[cron] Database ping failed');
      return HttpResponse(c).serviceUnavailable(
        `Database ping failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  public async autoStartInternships(c: AppContext) {
    const result = await internshipService.runInternshipCronAutomations();

    return HttpResponse(c).ok(
      result,
      undefined,
      `Success internship scheduled job. Started: ${result.started}, Completed: ${result.completed}`,
    );
  }

  /**
   * Preview inactive users yang akan dihapus
   * GET /api/cron/cleanup/preview?gracePeriod=30
   */
  public async previewInactiveUsers(c: AppContext) {
    const gracePeriod = Number(c.query.gracePeriod) || 30;
    const result = await cleanupService.getInactiveUsersCount(gracePeriod);

    return HttpResponse(c).ok(
      result,
      undefined,
      `Found ${result.count} inactive users eligible for deletion.`,
    );
  }

  /**
   * Hapus user yang sudah dinonaktifkan
   * POST /api/cron/cleanup/users?gracePeriod=30
   *
   * IMPORTANT: Ini adalah operasi PERMANEN dan tidak bisa di-undo!
   * Pastikan sudah review dengan endpoint /cleanup/preview terlebih dahulu.
   */
  public async deleteInactiveUsers(c: AppContext) {
    const gracePeriod = Number(c.query.gracePeriod) || 30;

    // Gunakan system user ID atau user yang menjalankan cron
    const systemUserId = c.user?.id;

    const result = await cleanupService.deleteInactiveUsers(gracePeriod, systemUserId);

    return HttpResponse(c).ok(
      result,
      undefined,
      `Cleanup completed. Deleted ${result.deletedCount} inactive users.`,
    );
  }

  /**
   * Hapus orphaned files
   * POST /api/cron/cleanup/files?gracePeriod=60
   */
  public async deleteOrphanedFiles(c: AppContext) {
    const gracePeriod = Number(c.query.gracePeriod) || 60;
    const result = await cleanupService.deleteOrphanedFiles(gracePeriod);

    return HttpResponse(c).ok(
      result,
      undefined,
      `Cleanup completed. Deleted ${result.deletedCount} orphaned files.`,
    );
  }

  /**
   * Preview sertifikat yang mendekati batas retensi H-3 / telah melewati retensi 15 hari R2
   * GET /api/v1/cron/cleanup/certificates/preview
   */
  public async previewExpiredCertificates(c: AppContext) {
    const result = await certificateService.previewCertificateR2Retention();

    return HttpResponse(c).ok(
      result,
      undefined,
      `Found ${result.expiringSoonCount} certificate(s) in H-3 reminder window and ${result.expiredCount} expired certificate PDF(s).`,
    );
  }

  /**
   * Jalankan pengingat H-3 dan hapus file PDF sertifikat yang sudah melewati retensi 15 hari dari Cloudflare R2
   * POST /api/v1/cron/cleanup/certificates
   */
  public async cleanupExpiredCertificates(c: AppContext) {
    const result = await certificateService.runCertificateR2RetentionJob();

    return HttpResponse(c).ok(
      result,
      undefined,
      `Certificate retention job completed. Reminded: ${result.remindedCount}, Deleted: ${result.deletedCount}, Failed: ${result.failedCount}.`,
    );
  }

  /**
   * Preview peserta selesai magang yang tidak aktif >= 60 hari (2 bulan) dan siap diarsipkan
   * GET /api/v1/cron/cleanup/archives/preview
   */
  public async previewAlumniArchives(c: AppContext) {
    const result = await archiveService.previewEligibleArchives();

    return HttpResponse(c).ok(
      result,
      undefined,
      `Found ${result.readyCount} ready alumni archive candidate(s) (${result.skippedPendingEvaluationCount} awaiting FINAL evaluation).`,
    );
  }

  /**
   * Jalankan arsip otomatis alumni inaktif >= 60 hari (hapus log absensi & lampiran, simpan resume)
   * POST /api/v1/cron/cleanup/archives
   */
  public async cleanupAlumniArchives(c: AppContext) {
    const result = await archiveService.runAutoArchiveJob();

    return HttpResponse(c).ok(
      result,
      undefined,
      `Alumni archive job completed. Archived: ${result.archivedCount}, Purged attendance: ${result.purgedAttendanceRows}, Purged files: ${result.purgedFileCount}, Failed: ${result.failedCount}.`,
    );
  }

  /**
   * Preview log database (IotAttendanceLog, AuditLog, ActivityLog, RefreshToken)
   * yang telah melewati masa retensi (default 30 hari).
   * GET /api/v1/cron/cleanup/logs/preview?retentionDays=30
   */
  public async previewExpiredLogs(c: AppContext) {
    const result = await cleanupService.previewLogRetention(c.query?.retentionDays);

    return HttpResponse(c).ok(
      result,
      undefined,
      `Found ${result.eligible.total} log/token record(s) older than ${result.retentionDays} days eligible for cleanup.`,
    );
  }

  /**
   * Hapus otomatis log database & refresh token kedaluwarsa melewati masa retensi (default 30 hari).
   * POST /api/v1/cron/cleanup/logs?retentionDays=30
   */
  public async cleanupExpiredLogs(c: AppContext) {
    const result = await cleanupService.pruneExpiredLogs({
      retentionDays: c.query?.retentionDays,
      actorUserId: c.user?.id,
    });

    return HttpResponse(c).ok(
      result,
      undefined,
      `Log retention cleanup completed (${result.retentionDays} days). Deleted ${result.totalDeleted} record(s).`,
    );
  }
}

export default new CronController();
