import archiveService from '@/services/archive.service';
import { getLogger } from '@/utils/logger';
import { cron } from '@elysiajs/cron';
import type Elysia from 'elysia';

export const ARCHIVE_ALUMNI_CRON_NAME = 'internship-alumni-archive';

let isArchiveAlumniRunning = false;

/**
 * Menjalankan job arsip alumni otomatis untuk peserta selesai magang yang
 * tidak membuka aplikasi >= 60 hari (2 bulan) dengan overlap guard.
 */
export async function executeArchiveAlumniCron(): Promise<void> {
  if (isArchiveAlumniRunning) {
    getLogger().warn(
      '[cron] Internship alumni archive job skipped because a previous run is still active.',
    );
    return;
  }

  isArchiveAlumniRunning = true;
  try {
    const result = await archiveService.runAutoArchiveJob();
    getLogger().info(
      {
        eligibleCount: result.eligibleCount,
        archivedCount: result.archivedCount,
        skippedPendingEvaluationCount: result.skippedPendingEvaluationCount,
        purgedAttendanceRows: result.purgedAttendanceRows,
        purgedFileCount: result.purgedFileCount,
        failedCount: result.failedCount,
      },
      '[cron] Internship alumni archive job completed.',
    );
  } catch (error) {
    getLogger().error({ err: error }, '[cron] Internship alumni archive job failed.');
  } finally {
    isArchiveAlumniRunning = false;
  }
}

export const archiveAlumniCronPlugin = cron({
  name: ARCHIVE_ALUMNI_CRON_NAME,
  pattern: '0 4 * * *',
  timezone: 'Asia/Jakarta',
  protect: true,
  catch: (error) => {
    getLogger().error({ err: error }, '[cron] Unhandled error in internship alumni archive cron.');
  },
  run: async () => {
    await executeArchiveAlumniCron();
  },
});

export function stopArchiveAlumniCron(app: Elysia): void {
  const cronMap = (app.store as { cron?: Record<string, { stop?: () => void }> } | undefined)?.cron;
  const job = cronMap?.[ARCHIVE_ALUMNI_CRON_NAME];
  if (job?.stop) {
    job.stop();
    getLogger().info('[cron] Internship alumni archive cron stopped.');
  }
}
