import type { AppContext } from '@/contex';
import idCardController from '@/controllers/IdCardController';
import {
  IdCardDownloadQuery,
  IdCardInternshipIdParam,
  IdCardOfficeQuery,
  SaveIdCardLayoutDto,
  UpsertIdCardSettingDto,
} from '@/dtos/id-card.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import Elysia from 'elysia';

/**
 * Routes modul ID Card Peserta Magang & Pengaturan Builder (HR_ADMIN).
 */
class IdCardRouter {
  public idCardRouter;

  constructor() {
    this.idCardRouter = new Elysia();
    this.routes();
  }

  private routes() {
    // ─── Intern & Print Endpoints ────────────────────────────────────
    this.idCardRouter.group('/id-cards', (app) =>
      app
        // GET /id-cards/me (INTERN)
        .get('/me', (c: AppContext) => idCardController.getMyIdCard(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
        })
        // GET /id-cards/me/download?layout=card|a4 (INTERN)
        .get('/me/download', (c: AppContext) => idCardController.downloadMine(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
          query: IdCardDownloadQuery,
        })
        // GET /id-cards/:internshipId/download?layout=card|a4 (HR_ADMIN, SUPERVISOR)
        .get(
          '/:internshipId/download',
          (c: AppContext) => idCardController.downloadByInternship(c),
          {
            beforeHandle: [
              verifyToken().beforeHandle,
              requireRole(['hr_admin', 'supervisor']).beforeHandle,
            ],
            params: IdCardInternshipIdParam,
            query: IdCardDownloadQuery,
          },
        ),
    );

    // ─── HR Admin ID Card Settings & Builder Layout Endpoints ────────
    this.idCardRouter.group('/id-card-settings', (app) =>
      app
        // GET /id-card-settings (HR_ADMIN)
        .get('/', (c: AppContext) => idCardController.listSettings(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        })
        // GET /id-card-settings/effective?officeLocationId= (HR_ADMIN)
        .get('/effective', (c: AppContext) => idCardController.getSettingForScope(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          query: IdCardOfficeQuery,
        })
        // GET /id-card-settings/layout?officeLocationId= (HR_ADMIN)
        .get('/layout', (c: AppContext) => idCardController.getLayout(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          query: IdCardOfficeQuery,
        })
        // PATCH /id-card-settings/layout (HR_ADMIN)
        .patch('/layout', (c: AppContext) => idCardController.saveLayout(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          body: SaveIdCardLayoutDto,
        })
        // POST /id-card-settings (HR_ADMIN)
        .post('/', (c: AppContext) => idCardController.upsertSetting(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          body: UpsertIdCardSettingDto,
        })
        // PATCH /id-card-settings (HR_ADMIN)
        .patch('/', (c: AppContext) => idCardController.upsertSetting(c), {
          beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
          body: UpsertIdCardSettingDto,
        }),
    );
  }
}

export default new IdCardRouter().idCardRouter;
