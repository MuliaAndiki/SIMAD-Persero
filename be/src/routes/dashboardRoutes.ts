import type { AppContext } from '@/contex';
import dashboardController from '@/controllers/DashboardController';
import { RecentActivityQuery, SupervisorAttendanceTrendQuery } from '@/dtos/dashboard.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import Elysia from 'elysia';

/**
 * Routes modul Dashboard — endpoint dipisah per role, tidak berbagi prefix
 * `/dashboard` antar role. Setiap role punya namespace sendiri, disamakan
 * dengan folder rute frontend `(private)/<ROLE>/dashboard`.
 * Source: docs/07-api-specification.md §19
 */
class DashboardRouter {
  public dashboardRouter;

  constructor() {
    this.dashboardRouter = new Elysia();
    this.routes();
  }

  private routes() {
    // ─── Intern Dashboard ──────────────────────────────────────────

    // 19.1 GET /intern/dashboard (INTERN)
    this.dashboardRouter.get(
      '/intern/dashboard',
      (c: AppContext) => dashboardController.internDashboard(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      },
    );

    // ─── HR Admin Dashboard & Analytics ────────────────────────────

    // 19.2 GET /hr-admin/dashboard (HR_ADMIN)
    this.dashboardRouter.get(
      '/hr-admin/dashboard',
      (c: AppContext) => dashboardController.hrDashboard(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      },
    );

    // 19.4 GET /hr-admin/dashboard/statistics (HR_ADMIN)
    this.dashboardRouter.get(
      '/hr-admin/dashboard/statistics',
      (c: AppContext) => dashboardController.statistics(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      },
    );

    // 19.5 GET /hr-admin/dashboard/charts (HR_ADMIN)
    this.dashboardRouter.get(
      '/hr-admin/dashboard/charts',
      (c: AppContext) => dashboardController.charts(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      },
    );

    // 19.6 GET /hr-admin/dashboard/recent-activities (HR_ADMIN)
    this.dashboardRouter.get(
      '/hr-admin/dashboard/recent-activities',
      (c: AppContext) => dashboardController.recentActivities(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        query: RecentActivityQuery,
      },
    );

    // ─── Supervisor Dashboard ──────────────────────────────────────

    // 19.3 GET /supervisor/dashboard (SUPERVISOR)
    this.dashboardRouter.get(
      '/supervisor/dashboard',
      (c: AppContext) => dashboardController.supervisorDashboard(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['supervisor']).beforeHandle],
      },
    );

    // 19.3a GET /supervisor/dashboard/attendance-trend (SUPERVISOR)
    this.dashboardRouter.get(
      '/supervisor/dashboard/attendance-trend',
      (c: AppContext) => dashboardController.supervisorAttendanceTrend(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['supervisor']).beforeHandle],
        query: SupervisorAttendanceTrendQuery,
      },
    );

    // ─── Receptionist Dashboard ────────────────────────────────────

    // GET /receptionist/dashboard (RECEPTIONIST)
    this.dashboardRouter.get(
      '/receptionist/dashboard',
      (c: AppContext) => dashboardController.receptionistDashboard(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['receptionist']).beforeHandle],
      },
    );
  }
}

export default new DashboardRouter().dashboardRouter;
