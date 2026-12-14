import certificateService from '@/services/certificate.service';
import { getLogger } from '@/utils/logger';
import { cron } from '@elysiajs/cron';
import type Elysia from 'elysia';

export const CERTIFICATE_RETENTION_CRON_NAME = 'certificate-r2-retention';

let isCertificateRetentionRunning = false;

/**
 * Menjalankan job pengingat H-3 dan penghapusan file PDF sertifikat R2 (>15 hari)
 * dengan overlap guard agar tidak berjalan ganda.
 */
export async function executeCertificateRetentionCron(): Promise<void> {
  if (isCertificateRetentionRunning) {
    getLogger().warn(
      '[cron] Certificate R2 retention job skipped because a previous run is still active.',
    );
    return;
  }

  isCertificateRetentionRunning = true;
  try {
    const result = await certificateService.runCertificateR2RetentionJob();
    getLogger().info(
      {
        remindedCount: result.remindedCount,
        deletedCount: result.deletedCount,
        failedCount: result.failedCount,
      },
      '[cron] Certificate R2 retention job completed.',
    );
  } catch (error) {
    getLogger().error({ err: error }, '[cron] Certificate R2 retention job failed.');
  } finally {
    isCertificateRetentionRunning = false;
  }
}

export const certificateRetentionCronPlugin = cron({
  name: CERTIFICATE_RETENTION_CRON_NAME,
  pattern: '30 3 * * *',
  timezone: 'Asia/Jakarta',
  protect: true,
  catch: (error) => {
    getLogger().error({ err: error }, '[cron] Unhandled error in certificate R2 retention cron.');
  },
  run: async () => {
    await executeCertificateRetentionCron();
  },
});

export function stopCertificateRetentionCron(app: Elysia): void {
  const cronMap = (app.store as { cron?: Record<string, { stop?: () => void }> } | undefined)?.cron;
  const job = cronMap?.[CERTIFICATE_RETENTION_CRON_NAME];
  if (job?.stop) {
    job.stop();
    getLogger().info('[cron] Certificate R2 retention cron stopped.');
  }
}
