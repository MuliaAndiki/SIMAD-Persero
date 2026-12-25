import type { AppContext } from '@/contex';
import evaluationController from '@/controllers/EvaluationController';
import { EvaluationListQuery, InternshipIdParam, SaveEvaluationDto } from '@/dtos/evaluation.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import Elysia from 'elysia';

/**
 * Routes modul Internship Evaluation (Penilaian Pembimbing & Monitoring HR Admin).
 */
class EvaluationRouter {
  public evaluationRouter;

  constructor() {
    this.evaluationRouter = new Elysia();
    this.routes();
  }

  private routes() {
    // ─── Supervisor & Intern Evaluation Endpoints ──────────────────

    // GET /supervisor/internships/:id/evaluation (SUPERVISOR, HR_ADMIN, INTERN)
    this.evaluationRouter.get(
      '/supervisor/internships/:id/evaluation',
      (c: AppContext) => evaluationController.getEvaluation(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['supervisor', 'hr_admin', 'intern']).beforeHandle,
        ],
        params: InternshipIdParam,
      },
    );

    // POST /supervisor/internships/:id/evaluation (SUPERVISOR save draft)
    this.evaluationRouter.post(
      '/supervisor/internships/:id/evaluation',
      (c: AppContext) => evaluationController.saveDraft(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['supervisor']).beforeHandle],
        params: InternshipIdParam,
        body: SaveEvaluationDto,
      },
    );

    // PATCH /supervisor/internships/:id/evaluation (SUPERVISOR update draft)
    this.evaluationRouter.patch(
      '/supervisor/internships/:id/evaluation',
      (c: AppContext) => evaluationController.updateDraft(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['supervisor']).beforeHandle],
        params: InternshipIdParam,
        body: SaveEvaluationDto,
      },
    );

    // POST /supervisor/internships/:id/evaluation/submit (SUPERVISOR finalize)
    this.evaluationRouter.post(
      '/supervisor/internships/:id/evaluation/submit',
      (c: AppContext) => evaluationController.submit(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['supervisor']).beforeHandle],
        params: InternshipIdParam,
        body: SaveEvaluationDto,
      },
    );

    // ─── HR Admin Evaluation Monitoring ────────────────────────────

    // GET /hr-admin/evaluations (HR_ADMIN)
    this.evaluationRouter.get(
      '/hr-admin/evaluations',
      (c: AppContext) => evaluationController.listAll(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        query: EvaluationListQuery,
      },
    );
  }
}

export default new EvaluationRouter().evaluationRouter;
