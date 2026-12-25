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
 * Source: docs/07-api-specification.md §17
 */
class CertificateRouter {
  public certificateRouter;

  constructor() {
    this.certificateRouter = new Elysia();
    this.routes();
  }

  private routes() {
    // ─── Public Certificate Verification ────────────────────────────

    // GET /certificates/verify/:verificationCode (PUBLIC)
    this.certificateRouter.get(
      '/certificates/verify/:verificationCode',
      (c: AppContext) => certificateController.verify(c),
      {
        params: CertificateVerifyParam,
      },
    );

    // ─── Certificate Intern & HR Admin Routes (Static before :id) ───

    // GET /certificates/pending-approval (HR_ADMIN)
    this.certificateRouter.get(
      '/certificates/pending-approval',
      (c: AppContext) => certificateController.getPendingApprovals(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        query: CertificateListQuery,
      },
    );

    // GET /certificates (HR_ADMIN)
    this.certificateRouter.get('/certificates', (c: AppContext) => certificateController.list(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      query: CertificateListQuery,
    });

    // GET /certificates/me (INTERN)
    this.certificateRouter.get(
      '/certificates/me',
      (c: AppContext) => certificateController.getMyCertificate(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      },
    );

    // GET /certificates/me/download (INTERN)
    this.certificateRouter.get(
      '/certificates/me/download',
      (c: AppContext) => certificateController.downloadMine(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      },
    );

    // POST /certificates/generate (HR_ADMIN)
    this.certificateRouter.post(
      '/certificates/generate',
      (c: AppContext) => certificateController.generate(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin']).beforeHandle,
          idempotencyMiddleware.beforeHandle,
        ],
        afterHandle: [idempotencyMiddleware.afterHandle],
        body: GenerateCertificateDto,
      },
    );

    // ─── Certificate Dynamic Detail & Workflow Routes ───────────────

    // PATCH /certificates/:id/approve (HR_ADMIN)
    this.certificateRouter.patch(
      '/certificates/:id/approve',
      (c: AppContext) => certificateController.approve(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        params: CertificateParamId,
        body: ApproveCertificateDto,
      },
    );

    // PATCH /certificates/:id/reject (HR_ADMIN)
    this.certificateRouter.patch(
      '/certificates/:id/reject',
      (c: AppContext) => certificateController.reject(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        params: CertificateParamId,
        body: RejectCertificateDto,
      },
    );

    // POST /certificates/:id/regenerate (HR_ADMIN)
    this.certificateRouter.post(
      '/certificates/:id/regenerate',
      (c: AppContext) => certificateController.regenerate(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin']).beforeHandle,
          idempotencyMiddleware.beforeHandle,
        ],
        afterHandle: [idempotencyMiddleware.afterHandle],
        params: CertificateParamId,
      },
    );

    // GET /certificates/:certificateId/download (INTERN owner, HR_ADMIN, SUPERVISOR)
    this.certificateRouter.get(
      '/certificates/:certificateId/download',
      (c: AppContext) => certificateController.download(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['intern', 'hr_admin', 'supervisor']).beforeHandle,
        ],
        params: CertificateIdParam,
      },
    );

    // GET /certificates/:certificateId (INTERN owner, HR_ADMIN, SUPERVISOR)
    this.certificateRouter.get(
      '/certificates/:certificateId',
      (c: AppContext) => certificateController.getById(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['intern', 'hr_admin', 'supervisor']).beforeHandle,
        ],
        params: CertificateIdParam,
      },
    );

    // ─── Certificate Settings & Layout Builder (HR_ADMIN) ───────────

    // GET /certificate-settings (HR_ADMIN)
    this.certificateRouter.get(
      '/certificate-settings',
      (c: AppContext) => certificateController.listOfficeSettings(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      },
    );

    // GET /certificate-settings/layout?officeLocationId= (HR_ADMIN)
    this.certificateRouter.get(
      '/certificate-settings/layout',
      (c: AppContext) => certificateController.getLayout(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        query: CertificateLayoutQuery,
      },
    );

    // PATCH /certificate-settings/layout (HR_ADMIN)
    this.certificateRouter.patch(
      '/certificate-settings/layout',
      (c: AppContext) => certificateController.saveLayout(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        body: SaveCertificateLayoutDto,
      },
    );

    // GET /certificate-settings/general (HR_ADMIN)
    this.certificateRouter.get(
      '/certificate-settings/general',
      (c: AppContext) => certificateController.getGeneralSettings(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      },
    );

    // PATCH /certificate-settings/general (HR_ADMIN)
    this.certificateRouter.patch(
      '/certificate-settings/general',
      (c: AppContext) => certificateController.saveGeneralSettings(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        body: UpdateCertificateSettingsDto,
      },
    );

    // POST /certificate-settings (HR_ADMIN)
    this.certificateRouter.post(
      '/certificate-settings',
      (c: AppContext) => certificateController.saveOfficeSetting(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        body: UpsertCertificateSettingDto,
      },
    );

    // GET /certificate-settings/:officeLocationId (HR_ADMIN — after static routes)
    this.certificateRouter.get(
      '/certificate-settings/:officeLocationId',
      (c: AppContext) => certificateController.getOfficeSetting(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        params: OfficeLocationIdParam,
      },
    );

    // PATCH /certificate-settings/:id (HR_ADMIN)
    this.certificateRouter.patch(
      '/certificate-settings/:id',
      (c: AppContext) => certificateController.saveOfficeSetting(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        params: CertificateParamId,
        body: UpsertCertificateSettingDto,
      },
    );
  }
}

export default new CertificateRouter().certificateRouter;
