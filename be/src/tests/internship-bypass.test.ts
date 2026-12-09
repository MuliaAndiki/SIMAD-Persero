import { describe, expect, it } from 'bun:test';
import { requireRole } from '@/middlewares/auth';
import internshipService, {
  type BypassAttendanceRowInput,
  combineWibDateTime,
  planBypassAttendanceUpdates,
} from '@/services/internship.service';
import { AttendanceLogAction, AttendanceStatus, CheckInStatus, CheckOutStatus } from '@/types/attendance.types';

function makeMockContext(roles?: string[]) {
  return {
    user: roles
      ? {
          id: '00000000-0000-0000-0000-000000000001',
          email: 'user@simad.com',
          fullName: 'Test User',
          emailVerified: true,
          isActive: true,
          roles,
        }
      : undefined,
    request: new Request('http://localhost:5000/api/v1/internships/test-id/bypass-complete', {
      method: 'PATCH',
    }),
    set: { headers: {} },
    store: {},
    params: { id: 'test-id' },
    query: {},
    body: {},
    json: (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  } as any;
}

describe('Internship Bypass Complete — RBAC & Attendance Logic', () => {
  it('allows ONLY hr_admin via requireRole middleware and blocks intern/supervisor/receptionist/unauthenticated', async () => {
    const guard = requireRole(['hr_admin']);

    // HR Admin lolos (beforeHandle returns undefined)
    const adminResult = guard.beforeHandle(makeMockContext(['hr_admin']));
    expect(adminResult).toBeUndefined();

    // Role lain harus ditolak 403 Forbidden
    for (const blockedRoles of [['intern'], ['supervisor'], ['receptionist'], []]) {
      const res = guard.beforeHandle(makeMockContext(blockedRoles));
      expect(res).toBeInstanceOf(Response);
      expect(res?.status).toBe(403);
    }

    // Tanpa user (unauthenticated) harus ditolak 403
    const unauthRes = guard.beforeHandle(makeMockContext(undefined));
    expect(unauthRes).toBeInstanceOf(Response);
    expect(unauthRes?.status).toBe(403);
  });

  it('enforces hr_admin role check inside InternshipService.bypassComplete (defense-in-depth)', async () => {
    for (const nonAdminRoles of [['intern'], ['supervisor'], ['receptionist'], []]) {
      await expect(
        internshipService.bypassComplete('00000000-0000-0000-0000-000000000099', 'actor-id', nonAdminRoles),
      ).rejects.toMatchObject({
        status: 403,
      });
    }
  });

  it('converts WIB HH:mm accurately to UTC timestamps', () => {
    const date = new Date('2026-12-08T00:00:00.000Z');
    const checkIn = combineWibDateTime(date, '07:55');
    const checkOut = combineWibDateTime(date, '17:05');

    expect(checkIn.toISOString()).toBe('2026-12-08T00:55:00.000Z');
    expect(checkOut.toISOString()).toBe('2026-12-08T10:05:00.000Z');

    // Lintas hari UTC (06:30 WIB = 23:30 UTC hari sebelumnya)
    const earlyMorning = combineWibDateTime(date, '06:30');
    expect(earlyMorning.toISOString()).toBe('2026-12-07T23:30:00.000Z');
  });

  it('rejects invalid time format or checkInTime >= checkOutTime', () => {
    expect(() =>
      planBypassAttendanceUpdates({
        attendances: [],
        checkInTime: '17:05',
        checkOutTime: '07:55',
      }),
    ).toThrow('Jam check-in harus lebih awal dari jam check-out.');

    expect(() =>
      planBypassAttendanceUpdates({
        attendances: [],
        checkInTime: '25:99',
        checkOutTime: '17:05',
      }),
    ).toThrow('Format waktu tidak valid');
  });

  it('skips WEEKEND/HOLIDAY, preserves COMPLETED by default, completes ABSENT & partial rows with logs', () => {
    const existingCheckIn = new Date('2026-12-03T01:10:00.000Z'); // 08:10 WIB (LATE)
    const rows: BypassAttendanceRowInput[] = [
      {
        id: 'att-1',
        attendanceDate: new Date('2026-12-01T00:00:00.000Z'),
        checkInAt: null,
        checkOutAt: null,
        checkInStatus: AttendanceStatus.ABSENT,
        checkOutStatus: AttendanceStatus.ABSENT,
        attendanceStatus: AttendanceStatus.ABSENT,
        notes: null,
      },
      {
        id: 'att-2',
        attendanceDate: new Date('2026-12-02T00:00:00.000Z'),
        checkInAt: new Date('2026-12-02T00:50:00.000Z'),
        checkOutAt: new Date('2026-12-02T10:05:00.000Z'),
        checkInStatus: CheckInStatus.PRESENT,
        checkOutStatus: CheckOutStatus.COMPLETED,
        attendanceStatus: AttendanceStatus.COMPLETED,
        notes: 'Absen asli',
      },
      {
        id: 'att-3',
        attendanceDate: new Date('2026-12-03T00:00:00.000Z'),
        checkInAt: existingCheckIn,
        checkOutAt: null,
        checkInStatus: CheckInStatus.LATE,
        checkOutStatus: null,
        attendanceStatus: AttendanceStatus.LATE,
        notes: null,
      },
      {
        id: 'att-4',
        attendanceDate: new Date('2026-12-05T00:00:00.000Z'),
        checkInAt: null,
        checkOutAt: null,
        checkInStatus: null,
        checkOutStatus: null,
        attendanceStatus: 'WEEKEND',
        notes: 'Sabtu',
      },
      {
        id: 'att-5',
        attendanceDate: new Date('2026-12-25T00:00:00.000Z'),
        checkInAt: null,
        checkOutAt: null,
        checkInStatus: null,
        checkOutStatus: null,
        attendanceStatus: 'HOLIDAY',
        notes: 'Hari Raya Natal',
      },
    ];

    const plan = planBypassAttendanceUpdates({
      attendances: rows,
      officeCoords: { latitude: -6.2088, longitude: 106.8456 },
    });

    expect(plan.summary.totalRecords).toBe(5);
    expect(plan.summary.updatedWorkdays).toBe(2); // att-1 & att-3
    expect(plan.summary.alreadyCompleted).toBe(1); // att-2
    expect(plan.summary.skippedNonWorkingDays).toBe(2); // att-4 & att-5
    expect(plan.summary.logsCreated).toBe(3); // 2 untuk att-1 + 1 CHECK_OUT untuk att-3

    // att-1: ABSENT -> PRESENT/COMPLETED (550 menit)
    expect(plan.updates[0].id).toBe('att-1');
    expect(plan.updates[0].data.checkInStatus).toBe(CheckInStatus.PRESENT);
    expect(plan.updates[0].data.checkOutStatus).toBe(CheckOutStatus.COMPLETED);
    expect(plan.updates[0].data.attendanceStatus).toBe(AttendanceStatus.COMPLETED);
    expect(plan.updates[0].data.totalWorkMinutes).toBe(550);

    // att-3: checkInAt asli dipertahankan, checkOutAt dilengkapi
    expect(plan.updates[1].id).toBe('att-3');
    expect(plan.updates[1].data.checkInAt.toISOString()).toBe(existingCheckIn.toISOString());
    expect(plan.updates[1].data.checkInStatus).toBe(CheckInStatus.LATE);
    expect(plan.updates[1].data.checkOutStatus).toBe(CheckOutStatus.COMPLETED);
    expect(plan.updates[1].data.attendanceStatus).toBe(AttendanceStatus.COMPLETED);
    expect(plan.updates[1].data.totalWorkMinutes).toBe(535);

    const actionsForAtt3 = plan.logsToCreate
      .filter((l) => l.attendanceId === 'att-3')
      .map((l) => l.action);
    expect(actionsForAtt3).toEqual([AttendanceLogAction.CHECK_OUT]);
  });

  it('overwrites existing COMPLETED workdays when overwriteExisting is true', () => {
    const rows: BypassAttendanceRowInput[] = [
      {
        id: 'att-1',
        attendanceDate: new Date('2026-12-02T00:00:00.000Z'),
        checkInAt: new Date('2026-12-02T01:30:00.000Z'),
        checkOutAt: new Date('2026-12-02T10:00:00.000Z'),
        checkInStatus: CheckInStatus.LATE,
        checkOutStatus: CheckOutStatus.COMPLETED,
        attendanceStatus: AttendanceStatus.COMPLETED,
        notes: 'Terlambat',
      },
    ];

    const plan = planBypassAttendanceUpdates({
      attendances: rows,
      overwriteExisting: true,
      includeAttendanceLogs: false,
    });

    expect(plan.summary.updatedWorkdays).toBe(1);
    expect(plan.summary.alreadyCompleted).toBe(0);
    expect(plan.summary.logsCreated).toBe(0);
    expect(plan.updates[0].data.checkInStatus).toBe(CheckInStatus.PRESENT);
    expect(plan.updates[0].data.totalWorkMinutes).toBe(550);
  });
});
