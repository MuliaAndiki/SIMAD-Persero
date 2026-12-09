import type { AppContext } from '@/contex';
import attendanceController from '@/controllers/AttendanceController';
import {
  AttendanceExportQuery,
  AttendanceHistoryQuery,
  AttendanceIdParam,
  AttendanceListQuery,
  CheckInDto,
  CheckOutDto,
  OverrideAttendanceDto,
  SupervisorAttendanceQuery,
} from '@/dtos/attendance.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import { idempotency } from '@/middlewares/idempotency';
import { RateLimitRule, keyByUser, rateLimit } from '@/middlewares/rateLimit';
import Elysia from 'elysia';

const idempotencyMiddleware = idempotency();

/**
 * Routes for the Attendance module.
 * Base URL: /attendance
 * Source: docs/07-api-specification.md §16
 */
class AttendanceRouter {
  public attendanceRouter;

  constructor() {
    this.attendanceRouter = new Elysia({ prefix: '/attendance' });
    this.routes();
  }

  private routes() {
    // ─── Intern Routes ─────────────────────────────────────────

    // 16.1 POST /attendance/check-in (INTERN) — idempotency sebelum rateLimit agar retry jaringan terlayani
    this.attendanceRouter.post('/check-in', (c: AppContext) => attendanceController.checkIn(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['intern']).beforeHandle,
        idempotencyMiddleware.beforeHandle,
        rateLimit({ ...RateLimitRule.ATTENDANCE_CHECK_IN, keyGenerator: keyByUser }).beforeHandle,
      ],
      afterHandle: [idempotencyMiddleware.afterHandle],
      body: CheckInDto,
    });

    // 16.2 POST /attendance/check-out (INTERN) — idempotency sebelum rateLimit agar retry jaringan terlayani
    this.attendanceRouter.post('/check-out', (c: AppContext) => attendanceController.checkOut(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['intern']).beforeHandle,
        idempotencyMiddleware.beforeHandle,
        rateLimit({ ...RateLimitRule.ATTENDANCE_CHECK_OUT, keyGenerator: keyByUser }).beforeHandle,
      ],
      afterHandle: [idempotencyMiddleware.afterHandle],
      body: CheckOutDto,
    });

    // 16.3 GET /attendance/me (INTERN)
    this.attendanceRouter.get('/me', (c: AppContext) => attendanceController.getMyAttendance(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      query: AttendanceListQuery,
    });

    // 16.5 GET /attendance/today (INTERN)
    this.attendanceRouter.get('/today', (c: AppContext) => attendanceController.getToday(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
    });

    // 16.6 GET /attendance/summary (INTERN)
    this.attendanceRouter.get('/summary', (c: AppContext) => attendanceController.getSummary(c), {
      beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      query: AttendanceListQuery,
    });

    // ─── Supervisor Routes ─────────────────────────────────────

    // 16.7 GET /attendance/supervisor (SUPERVISOR)
    this.attendanceRouter.get(
      '/supervisor',
      (c: AppContext) => attendanceController.getSupervisorDashboard(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['supervisor']).beforeHandle],
        query: SupervisorAttendanceQuery,
      },
    );

    // ─── HR Admin Routes ───────────────────────────────────────

    // 16.9 GET /attendance/history (HR_ADMIN, SUPERVISOR)
    this.attendanceRouter.get('/history', (c: AppContext) => attendanceController.getHistory(c), {
      beforeHandle: [
        verifyToken().beforeHandle,
        requireRole(['hr_admin', 'supervisor']).beforeHandle,
      ],
      query: AttendanceHistoryQuery,
    });

    // 16.10 GET /attendance/export (HR_ADMIN, SUPERVISOR, INTERN)
    this.attendanceRouter.get(
      '/export',
      (c: AppContext) => attendanceController.exportAttendance(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'supervisor', 'intern']).beforeHandle,
        ],
        query: AttendanceExportQuery,
      },
    );

    // ─── Detail Routes (must be after static routes) ───────────

    // 16.4 GET /attendance/:id (HR_ADMIN, SUPERVISOR, INTERN)
    this.attendanceRouter.get(
      '/:attendanceId',
      (c: AppContext) => attendanceController.getById(c),
      {
        beforeHandle: [
          verifyToken().beforeHandle,
          requireRole(['hr_admin', 'supervisor', 'intern']).beforeHandle,
        ],
        params: AttendanceIdParam,
      },
    );

    // 16.8 PATCH /attendance/:id/override (SUPERVISOR)
    this.attendanceRouter.patch(
      '/:attendanceId/override',
      (c: AppContext) => attendanceController.override(c),
      {
        beforeHandle: [verifyToken().beforeHandle, requireRole(['supervisor']).beforeHandle],
        params: AttendanceIdParam,
        body: OverrideAttendanceDto,
      },
    );
  }
}

export default new AttendanceRouter().attendanceRouter;
