import cleanupService, { type LogRetentionCleanupResult } from '@/services/cleanup.service';
import { getLogger } from '@/utils/logger';
import { cron } from '@elysiajs/cron';
import type Elysia from 'elysia';

export const LOG_RETENTION_CRON_NAME = 'log-retention-30d';

let isLogRetentionRunning = false;

/**
 * Menjalankan job pembersihan log database (> 30 hari) dengan overlap guard
 * agar tidak dieksekusi ganda secara bersamaan.
 */
export async function executeLogRetentionCron(options?: {
  retentionDays?: unknown;
  actorUserId?: string;
}): Promise<LogRetentionCleanupResult | null> {
  if (isLogRetentionRunning) {
    getLogger().warn('[cron] Log retention job skipped because a previous run is still active.');
    return null;
  }

  isLogRetentionRunning = true;
  try {
    const result = await cleanupService.pruneExpiredLogs({
      retentionDays: options?.retentionDays,
      actorUserId: options?.actorUserId,
    });
    getLogger().info(
      {
        retentionDays: result.retentionDays,
        cutoffAt: result.cutoffDate.toISOString(),
        deleted: result.deleted,
        totalDeleted: result.totalDeleted,
        hasMore: result.hasMore,
        auditSummaryRecorded: result.auditSummaryRecorded,
      },
      '[cron] Log retention cleanup job completed.',
    );
    return result;
  } catch (error) {
    getLogger().error({ err: error }, '[cron] Log retention cleanup job failed.');
    return null;
  } finally {
    isLogRetentionRunning = false;
  }
}

export const logRetentionCronPlugin = cron({
  name: LOG_RETENTION_CRON_NAME,
  pattern: '30 4 * * *',
  timezone: 'Asia/Jakarta',
  protect: true,
  catch: (error) => {
    getLogger().error({ err: error }, '[cron] Unhandled error in log retention cron.');
  },
  run: async () => {
    await executeLogRetentionCron();
  },
});

export function stopLogRetentionCron(app: Elysia): void {
  const cronMap = (app.store as { cron?: Record<string, { stop?: () => void }> } | undefined)?.cron;
  const job = cronMap?.[LOG_RETENTION_CRON_NAME];
  if (job?.stop) {
    job.stop();
    getLogger().info('[cron] Log retention cron stopped.');
  }
}
