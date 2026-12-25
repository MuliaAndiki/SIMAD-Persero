import { timingSafeEqual } from 'node:crypto';
import type { AppContext } from '@/contex';
import cronController from '@/controllers/CronController';
import { HttpResponse } from '@/http';
import Elysia from 'elysia';

function isValidCronSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

class CronRouter {
  public cronRouter;

  constructor() {
    this.cronRouter = new Elysia({ prefix: '/cron' });
    this.routes();
  }

  private routes() {
    this.cronRouter.onBeforeHandle((c: AppContext) => {
      const authHeader = c.headers?.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return HttpResponse(c).unauthorized('Unauthorized: Missing or invalid token format');
      }

      const token = authHeader.substring(7);
      const cronSecret = process.env.CRON_SECRET;

      if (!cronSecret) {
        return HttpResponse(c).internalError(
          undefined,
          'Internal Server Error: CRON_SECRET not configured',
        );
      }

      if (!isValidCronSecret(token, cronSecret)) {
        return HttpResponse(c).forbidden('Forbidden: Invalid cron secret');
      }
    });

    // Database warm-up / ping (wake up DB connection to avoid cold start)
    this.cronRouter.get('/ping', async (c: AppContext) => cronController.pingDatabase(c));
    this.cronRouter.post('/ping', async (c: AppContext) => cronController.pingDatabase(c));

    this.cronRouter.get('/warmup', async (c: AppContext) => cronController.PingService(c));
    this.cronRouter.post('/warmup', async (c: AppContext) => cronController.PingService(c));

    // Internship automation: auto-start (PENDING -> ACTIVE) and auto-complete (ACTIVE -> COMPLETED)
    this.cronRouter.get('/internship', async (c: AppContext) =>
      cronController.autoStartInternships(c),
    );
    this.cronRouter.post('/internship', async (c: AppContext) =>
      cronController.autoStartInternships(c),
    );

    // Read-only preview
    this.cronRouter.get('/cleanup/preview', async (c: AppContext) =>
      cronController.previewInactiveUsers(c),
    );
    this.cronRouter.get('/cleanup/certificates/preview', async (c: AppContext) =>
      cronController.previewExpiredCertificates(c),
    );
    this.cronRouter.get('/cleanup/archives/preview', async (c: AppContext) =>
      cronController.previewAlumniArchives(c),
    );
    this.cronRouter.get('/cleanup/logs/preview', async (c: AppContext) =>
      cronController.previewExpiredLogs(c),
    );

    // Destructive cleanup endpoints — POST only (tidak boleh dijalankan lewat HTTP GET)
    this.cronRouter.post('/cleanup/users', async (c: AppContext) =>
      cronController.deleteInactiveUsers(c),
    );
    this.cronRouter.post('/cleanup/files', async (c: AppContext) =>
      cronController.deleteOrphanedFiles(c),
    );
    this.cronRouter.post('/cleanup/certificates', async (c: AppContext) =>
      cronController.cleanupExpiredCertificates(c),
    );
    this.cronRouter.post('/cleanup/archives', async (c: AppContext) =>
      cronController.cleanupAlumniArchives(c),
    );
    this.cronRouter.post('/cleanup/logs', async (c: AppContext) =>
      cronController.cleanupExpiredLogs(c),
    );
  }
}

export default new CronRouter().cronRouter;
