import type { AppContext } from '@/contex';
import certificateController from '@/controllers/CertificateController';
import {
  ApproveCertificateDto,
  CertificateIdParam,
  CertificateLayoutQuery,
  CertificateListQuery,
  CertificateParamId,
  CertificateVerifyParam,
  GenerateCertificateDto,
  OfficeLocationIdParam,
  RejectCertificateDto,
  SaveCertificateLayoutDto,
  UpdateCertificateSettingsDto,
  UpsertCertificateSettingDto,
} from '@/dtos/certificate.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import { idempotency } from '@/middlewares/idempotency';
import Elysia from 'elysia';

const idempotencyMiddleware = idempotency();

/**
 * Routes modul Certificate & Multi-Office Certificate Settings (v1.0.1).
 */
class CertificateRouter {
  public certificateRouter;

  constructor() {
    this.certificateRouter = new Elysia();
    this.routes();
  }

  private routes() {
    // ─── Certificate Endpoints ─────────────────────────────────────
    this.certificateRouter.group('/certificates', (app) =>
      app
        // GET /certificates/verify/:verificationCode (PUBLIC)
        .get('/verify/:verificationCode', (c: AppContext) => certificateController.verify(c), {
          params: CertificateVerifyParam,
        })
        // GET /certificates/pending-approval (HR_ADMIN)
        .get('/pending-approval', (c: AppContext) => certificateController.getPendingApprovals(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          query: CertificateListQuery,
        })
        // GET /certificates (HR_ADMIN)
        .get('/', (c: AppContext) => certificateController.list(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          query: CertificateListQuery,
        })
        // GET /certificates/me (INTERN)
        .get('/me', (c: AppContext) => certificateController.getMyCertificate(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
        })
        // GET /certificates/me/download (INTERN)
        .get('/me/download', (c: AppContext) => certificateController.downloadMine(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
        })
        // POST /certificates/generate (HR_ADMIN)
        .post('/generate', (c: AppContext) => certificateController.generate(c), {
          beforeHandle: [
            verifyToken().beforeHandle,
            requireRole(['hr_admin']).beforeHandle,
            idempotencyMiddleware.beforeHandle,
          ],
          afterHandle: [idempotencyMiddleware.afterHandle],
          body: GenerateCertificateDto,
        })
        // PATCH /certificates/:id/approve (HR_ADMIN)
        .patch('/:id/approve', (c: AppContext) => certificateController.approve(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          params: CertificateParamId,
          body: ApproveCertificateDto,
        })
        // PATCH /certificates/:id/reject (HR_ADMIN)
        .patch('/:id/reject', (c: AppContext) => certificateController.reject(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          params: CertificateParamId,
          body: RejectCertificateDto,
        })
        // POST /certificates/:id/regenerate (HR_ADMIN)
        .post('/:id/regenerate', (c: AppContext) => certificateController.regenerate(c), {
          beforeHandle: [
            verifyToken().beforeHandle,
            requireRole(['hr_admin']).beforeHandle,
            idempotencyMiddleware.beforeHandle,
          ],
          afterHandle: [idempotencyMiddleware.afterHandle],
          params: CertificateParamId,
        })
        // GET /certificates/:certificateId/download (INTERN owner, HR_ADMIN, SUPERVISOR)
        .get('/:certificateId/download', (c: AppContext) => certificateController.download(c), {
          beforeHandle: [
            verifyToken().beforeHandle,
            requireRole(['intern', 'hr_admin', 'supervisor']).beforeHandle,
          ],
          params: CertificateIdParam,
        })
        // GET /certificates/:certificateId (INTERN owner, HR_ADMIN, SUPERVISOR)
        .get('/:certificateId', (c: AppContext) => certificateController.getById(c), {
          beforeHandle: [
            verifyToken().beforeHandle,
            requireRole(['intern', 'hr_admin', 'supervisor']).beforeHandle,
          ],
          params: CertificateIdParam,
        }),
    );

    // ─── Certificate Setting Endpoints (per kantor & layout) ───────
    this.certificateRouter.group('/certificate-settings', (app) =>
      app
        // GET /certificate-settings (HR_ADMIN)
        .get('/', (c: AppContext) => certificateController.listOfficeSettings(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        })
        // GET /certificate-settings/layout?officeLocationId= (HR_ADMIN)
        .get('/layout', (c: AppContext) => certificateController.getLayout(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          query: CertificateLayoutQuery,
        })
        // PATCH /certificate-settings/layout (HR_ADMIN)
        .patch('/layout', (c: AppContext) => certificateController.saveLayout(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          body: SaveCertificateLayoutDto,
        })
        // GET /certificate-settings/general (HR_ADMIN)
        .get('/general', (c: AppContext) => certificateController.getGeneralSettings(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        })
        // PATCH /certificate-settings/general (HR_ADMIN)
        .patch('/general', (c: AppContext) => certificateController.saveGeneralSettings(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          body: UpdateCertificateSettingsDto,
        })
        // GET /certificate-settings/:officeLocationId (HR_ADMIN)
        .get('/:officeLocationId', (c: AppContext) => certificateController.getOfficeSetting(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          params: OfficeLocationIdParam,
        })
        // POST /certificate-settings (HR_ADMIN)
        .post('/', (c: AppContext) => certificateController.saveOfficeSetting(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          body: UpsertCertificateSettingDto,
        })
        // PATCH /certificate-settings/:id (HR_ADMIN)
        .patch('/:id', (c: AppContext) => certificateController.saveOfficeSetting(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          params: CertificateParamId,
          body: UpsertCertificateSettingDto,
        }),
    );
  }
}

export default new CertificateRouter().certificateRouter;
