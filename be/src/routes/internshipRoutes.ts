import type { AppContext } from '@/contex';
import internshipController from '@/controllers/InternshipController';
import {
  AssignSupervisorDto,
  BypassCompleteInternshipDto,
  ChangeDepartmentDto,
  CreateProfileInternDto,
  CreateSkillDto,
  ExtendInternshipDto,
  InternshipIdParam,
  InternshipQueryDto,
  MergeSkillDto,
  ProposeSkillDto,
  RescheduleStartDateDto,
  UpdateSkillDto,
  VerifySkillDto,
} from '@/dtos/internship.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import { idempotency } from '@/middlewares/idempotency';
import Elysia from 'elysia';

const idempotencyMiddleware = idempotency();

/**
 * Routes for the Internship module.
 * Base URL: /internships
 * Source: docs/07-api-specification.md §15
 */
class InternshipRouter {
  public internshipRouter;

  constructor() {
    this.internshipRouter = new Elysia({ prefix: '/internships' });
    this.routes();
  }

  private routes() {
    // ─── Intern Routes ─────────────────────────────────────────

    // 15.1 GET /internships/me — Get my internship (INTERN)
    this.internshipRouter.get('/me', (c: AppContext) => internshipController.getMyInternship(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
    });

    // ─── HR / Admin / Supervisor Routes ────────────────────────

    // 15.1b GET /internships — List all internships (HR_ADMIN, RECEPTIONIST)
    this.internshipRouter.get('/', (c: AppContext) => internshipController.list(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'receptionist']).beforeHandle,
      ],
      query: InternshipQueryDto,
    });

    // 15.2 GET /internships/:id — Internship detail (HR_ADMIN, SUPERVISOR, RECEPTIONIST)
    this.internshipRouter.get('/:id', (c: AppContext) => internshipController.getById(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'supervisor', 'receptionist']).beforeHandle,
      ],
      params: InternshipIdParam,
    });

    // 15.3 PATCH /internships/:id/start — Start internship (HR_ADMIN)
    this.internshipRouter.patch('/:id/start', (c: AppContext) => internshipController.start(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      params: InternshipIdParam,
    });

    // 15.4 PATCH /internships/:id/finish — Finish internship (HR_ADMIN)
    this.internshipRouter.patch('/:id/finish', (c: AppContext) => internshipController.finish(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin']).beforeHandle,
        idempotencyMiddleware.beforeHandle,
      ],
      afterHandle: [idempotencyMiddleware.afterHandle],
      params: InternshipIdParam,
    });

    // 15.4b PATCH /internships/:id/bypass-complete — Bypass attendance & complete internship (HR_ ADMIN ONLY)
    this.internshipRouter.patch(
      '/:id/bypass-complete',
      (c: AppContext) => internshipController.bypassComplete(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin']).beforeHandle,
          idempotencyMiddleware.beforeHandle,
        ],
        afterHandle: [idempotencyMiddleware.afterHandle],
        params: InternshipIdParam,
        body: BypassCompleteInternshipDto,
      },
    );

    // 15.5 PATCH /internships/:id/extend — Extend internship (HR_ADMIN)
    this.internshipRouter.patch('/:id/extend', (c: AppContext) => internshipController.extend(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      body: ExtendInternshipDto,
      params: InternshipIdParam,
    });

    // 15.5b PATCH /internships/:id/start-date — Reschedule start date (HR_ADMIN)
    this.internshipRouter.patch(
      '/:id/start-date',
      (c: AppContext) => internshipController.rescheduleStartDate(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        body: RescheduleStartDateDto,
        params: InternshipIdParam,
      },
    );

    // 15.6 PATCH /internships/:id/assign-supervisor — Assign supervisor (HR_ADMIN)
    this.internshipRouter.patch(
      '/:id/assign-supervisor',
      (c: AppContext) => internshipController.assignSupervisor(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        body: AssignSupervisorDto,
        params: InternshipIdParam,
      },
    );

    // 15.7 PATCH /internships/:id/change-department — Change department (HR_ADMIN)
    this.internshipRouter.patch(
      '/:id/change-department',
      (c: AppContext) => internshipController.changeDepartment(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        body: ChangeDepartmentDto,
        params: InternshipIdParam,
      },
    );

    // 15.8 PATCH /internships/:id/archive — Archive internship (HR_ADMIN)
    this.internshipRouter.patch(
      '/:id/archive',
      (c: AppContext) => internshipController.archive(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        params: InternshipIdParam,
      },
    );

    // ─── Intern Profile & Skills Routes ────────────────────────

    // POST /internships/profile (INTERN)
    this.internshipRouter.post(
      '/profile',
      (c: AppContext) => internshipController.internProfile(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
        body: CreateProfileInternDto,
      },
    );

    // GET /internships/profile (INTERN)
    this.internshipRouter.get(
      '/profile',
      (c: AppContext) => internshipController.getInternProfile(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      },
    );

    // GET /internships/skill (Authenticated)
    this.internshipRouter.get('/skill', (c: AppContext) => internshipController.getSkillAll(c), {
      beforeHandle: [verifyToken().beforeHandle],
    });

    // POST /internships/skill (HR_ADMIN, SUPERVISOR)
    this.internshipRouter.post('/skill', (c: AppContext) => internshipController.createSkill(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'supervisor']).beforeHandle,
      ],
      body: CreateSkillDto,
    });

    // POST /internships/propose-skill (INTERN)
    this.internshipRouter.post(
      '/propose-skill',
      (c: AppContext) => internshipController.proposeSkill(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
        body: ProposeSkillDto,
      },
    );

    // PUT /internships/skill/:id (HR_ADMIN, SUPERVISOR)
    this.internshipRouter.put(
      '/skill/:id',
      (c: AppContext) => internshipController.updateSkill(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'supervisor']).beforeHandle,
        ],
        body: UpdateSkillDto,
      },
    );

    // PATCH /internships/skill/:id/verify (HR_ADMIN, SUPERVISOR)
    this.internshipRouter.patch(
      '/skill/:id/verify',
      (c: AppContext) => internshipController.verifySkill(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'supervisor']).beforeHandle,
        ],
        body: VerifySkillDto,
      },
    );

    // POST /internships/skill/:id/merge (HR_ADMIN, SUPERVISOR)
    this.internshipRouter.post(
      '/skill/:id/merge',
      (c: AppContext) => internshipController.mergeSkill(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'supervisor']).beforeHandle,
        ],
        body: MergeSkillDto,
      },
    );

    // DELETE /internships/skill/:id (HR_ADMIN, SUPERVISOR)
    this.internshipRouter.delete(
      '/skill/:id',
      (c: AppContext) => internshipController.deleteSkill(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'supervisor']).beforeHandle,
        ],
      },
    );

    // POST /internships/add-skills (INTERN)
    this.internshipRouter.post(
      '/add-skills',
      (c: AppContext) => internshipController.AddSkillInternShip(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      },
    );

    // DELETE /internships/remove-skill/:skillId (INTERN)
    this.internshipRouter.delete(
      '/remove-skill/:skillId',
      (c: AppContext) => internshipController.removeSkillInternShip(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      },
    );
  }
}

export default new InternshipRouter().internshipRouter;
