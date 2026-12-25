import type { AppContext } from '@/contex';
import archiveController from '@/controllers/ArchiveController';
import { ArchiveQueryDto, RunArchiveBodyDto } from '@/dtos/archive.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import { idempotency } from '@/middlewares/idempotency';
import Elysia from 'elysia';

const idempotencyMiddleware = idempotency();

/**
 * Routes modul Archive (Alumni Retention & Analytics).
 * Base URL: /archives
 */
class ArchiveRouter {
  public archiveRouter;

  constructor() {
    this.archiveRouter = new Elysia({ prefix: '/archives' });
    this.routes();
  }

  private routes() {
    // ─── Analytics & Alumni Export (HR_ADMIN) ──────────────────────

    // GET /archives/summary (HR_ADMIN)
    this.archiveRouter.get('/summary', (c: AppContext) => archiveController.summary(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      query: ArchiveQueryDto,
    });

    // GET /archives/alumni (HR_ADMIN)
    this.archiveRouter.get('/alumni', (c: AppContext) => archiveController.listAlumni(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      query: ArchiveQueryDto,
    });

    // GET /archives/alumni/export (HR_ADMIN)
    this.archiveRouter.get('/alumni/export', (c: AppContext) => archiveController.exportAlumni(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      query: ArchiveQueryDto,
    });

    // ─── Batch Archival Preview & Execution (HR_ADMIN) ─────────────

    // GET /archives/preview (HR_ADMIN)
    this.archiveRouter.get('/preview', (c: AppContext) => archiveController.preview(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
    });

    // POST /archives/run (HR_ADMIN)
    this.archiveRouter.post('/run', (c: AppContext) => archiveController.runBatch(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin']).beforeHandle,
        idempotencyMiddleware.beforeHandle,
      ],
      afterHandle: [idempotencyMiddleware.afterHandle],
      body: RunArchiveBodyDto,
    });
  }
}

export default new ArchiveRouter().archiveRouter;
