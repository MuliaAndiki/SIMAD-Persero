import { afterEach, describe, expect, it } from 'bun:test';
import { randomUUID } from 'node:crypto';
import Elysia from 'elysia';
import axios from 'axios';
import prisma from '../../prisma/client';
import app from '@/app';
import { env } from '@/config/env.config';
import { invalidateAuthUserCache } from '@/middlewares/auth';
import { clearIdempotencyStore, idempotency } from '@/middlewares/idempotency';
import {
  RateLimitRule,
  clearRateLimitBuckets,
  keyByLoginEmail,
  keyByUser,
  rateLimit,
} from '@/middlewares/rateLimit';
import applicationService from '@/services/application.service';
import attendanceService from '@/services/attendance.service';
import calendarService from '@/services/calendar.service';
import dashboardService from '@/services/dashboard.service';
import notificationService from '@/services/notification.service';
import { ApplicationStatus } from '@/types/application.types';
import { InternshipStatus } from '@/types/internship.types';
import { signAccessToken } from '@/utils/auth.util';

const INTERNAL_API_KEY = env.INTERNAL_API_SECRET || '';

describe('Audit Remediation — Race Conditions, 100-User Burst & Bug Fixes', () => {
  afterEach(() => {
    clearRateLimitBuckets();
    clearIdempotencyStore();
    calendarService.clearCache();
    invalidateAuthUserCache();
  });

  // ── C1: CalendarService Cache & Singleflight ──────────────────────
  it('C1: coalesces 50 concurrent getDayStatus calls into 1 HTTP fetch and short-circuits weekends', async () => {
    const origGet = axios.get;
    let calls = 0;

    (axios as any).get = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 25));
      return {
        data: {
          items: [
            { start: { date: '2026-08-17' }, summary: 'Hari Kemerdekaan RI' },
          ],
        },
      };
    };

    try {
      // 1. Weekend short-circuit (2026-08-15 = Saturday) -> 0 upstream calls
      const sat = await calendarService.getDayStatus('2026-08-15');
      expect(sat.status).toBe('WEEKEND');
      expect(calls).toBe(0);

      // 2. 50 concurrent weekday requests -> exactly 1 upstream call (singleflight)
      const results = await Promise.all(
        Array.from({ length: 50 }, () => calendarService.getDayStatus('2026-08-17')),
      );
      expect(calls).toBe(1);
      expect(results.every((r) => r.status === 'HOLIDAY')).toBe(true);

      // 3. Subsequent weekday in same year -> 0 extra upstream calls (cache hit)
      const normalDay = await calendarService.getDayStatus('2026-08-18');
      expect(normalDay.status).toBe('WORKING_DAY');
      expect(calls).toBe(1);
    } finally {
      (axios as any).get = origGet;
    }
  });

  // ── C2: Dual-Key Login Rate Limit (Office NAT Wi-Fi Friendly) ─────
  it('C2: allows 40 distinct interns from the same office Wi-Fi IP while blocking 6th attempt for same email', async () => {
    const testApp = new Elysia()
      .derive(() => ({
        json(data: unknown, status = 200) {
          return new Response(JSON.stringify(data), {
            status,
            headers: { 'Content-Type': 'application/json' },
          });
        },
      }))
      .post('/login', () => ({ ok: true }), {
        beforeHandle: [
          rateLimit(RateLimitRule.LOGIN).beforeHandle as any,
          rateLimit({ ...RateLimitRule.LOGIN_ACCOUNT, keyGenerator: keyByLoginEmail })
            .beforeHandle as any,
        ],
      });

    // 40 different interns on the same office NAT IP -> all 40 succeed
    const statuses: number[] = [];
    for (let i = 1; i <= 40; i++) {
      const res = await testApp.handle(
        new Request('http://localhost/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '203.0.113.10',
          },
          body: JSON.stringify({ email: `intern${i}@pln.co.id`, password: 'secret' }),
        }),
      );
      statuses.push(res.status);
    }
    expect(statuses.every((s) => s === 200)).toBe(true);

    // 6 attempts for a single email -> 6th blocked with 429
    const bruteStatuses: number[] = [];
    for (let i = 1; i <= 6; i++) {
      const res = await testApp.handle(
        new Request('http://localhost/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '203.0.113.10',
          },
          body: JSON.stringify({ email: 'target@pln.co.id', password: 'wrong' }),
        }),
      );
      bruteStatuses.push(res.status);
    }
    expect(bruteStatuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(bruteStatuses[5]).toBe(429);
  });

  // ── C3: Lifecycle Per-Request Isolation (No c.store Singleton Race) ─
  it('C3: isolates X-Request-Id and process_time across 20 concurrent requests', async () => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, () =>
        app.handle(
          new Request('http://localhost/api/v1/health/warmup', {
            headers: { 'x-internal-api-key': INTERNAL_API_KEY },
          }),
        ),
      ),
    );

    const requestIds = new Set(responses.map((r) => r.headers.get('X-Request-Id')));
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(requestIds.size).toBe(20);
  });

  // ── C4: Idempotency Replay, User Scoping, & RateLimit Ordering ────
  it('C4: replays buffered response without Body already used, isolates users, and bypasses rateLimit on replay', async () => {
    let executions = 0;
    const idem = idempotency();

    const testApp = new Elysia()
      .derive(({ request }) => ({
        user: { id: request.headers.get('x-test-user') || 'user-a' },
        json(data: unknown, status = 200) {
          return new Response(JSON.stringify(data), {
            status,
            headers: { 'Content-Type': 'application/json' },
          });
        },
      }))
      .post(
        '/check-in',
        (c: any) => {
          executions += 1;
          return c.json({ ok: true, execution: executions, user: c.user.id }, 200);
        },
        {
          beforeHandle: [
            idem.beforeHandle as any,
            rateLimit({ ...RateLimitRule.ATTENDANCE_CHECK_IN, keyGenerator: keyByUser })
              .beforeHandle as any,
          ],
          afterHandle: [idem.afterHandle as any],
        },
      );

    // 1st request by user-a
    const r1 = await testApp.handle(
      new Request('http://localhost/check-in', {
        method: 'POST',
        headers: { 'Idempotency-Key': 'shared-key-123', 'x-test-user': 'user-a' },
      }),
    );
    expect(r1.status).toBe(200);
    const b1 = await r1.json();
    expect(b1).toEqual({ ok: true, execution: 1, user: 'user-a' });

    // 2nd + 3rd replay by user-a with same Idempotency-Key -> replayed 200 (not 429, no Body already used!)
    const r2 = await testApp.handle(
      new Request('http://localhost/check-in', {
        method: 'POST',
        headers: { 'Idempotency-Key': 'shared-key-123', 'x-test-user': 'user-a' },
      }),
    );
    const r3 = await testApp.handle(
      new Request('http://localhost/check-in', {
        method: 'POST',
        headers: { 'Idempotency-Key': 'shared-key-123', 'x-test-user': 'user-a' },
      }),
    );
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(200);
    expect(await r2.json()).toEqual({ ok: true, execution: 1, user: 'user-a' });
    expect(await r3.json()).toEqual({ ok: true, execution: 1, user: 'user-a' });
    expect(executions).toBe(1);

    // Same Idempotency-Key sent by user-b -> MUST execute independently (no cross-user leak!)
    const rB = await testApp.handle(
      new Request('http://localhost/check-in', {
        method: 'POST',
        headers: { 'Idempotency-Key': 'shared-key-123', 'x-test-user': 'user-b' },
      }),
    );
    expect(rB.status).toBe(200);
    expect(await rB.json()).toEqual({ ok: true, execution: 2, user: 'user-b' });
    expect(executions).toBe(2);
  });

  // ── C5: Double-Tap Race + 100-Concurrent Burst Stress Test ────────
  it('C5: prevents duplicate logs/violations on 10x double-tap AND handles 100 concurrent intern check-ins cleanly', async () => {
    const tag = `audit_${Date.now()}_${randomUUID().slice(0, 6)}`;
    const origGetDayStatus = calendarService.getDayStatus.bind(calendarService);
    const origValidateWindow = (attendanceService as any).validateTimeWindow.bind(attendanceService);

    // Stub calendar & time window so test runs deterministically at any hour/weekend
    (calendarService as any).getDayStatus = async (dateStr: string) => ({
      date: dateStr,
      status: 'WORKING_DAY',
      title: null,
    });
    (attendanceService as any).validateTimeWindow = () => {};

    const createdUserIds: string[] = [];
    const createdProfileIds: string[] = [];
    const createdInternshipIds: string[] = [];
    let officeId: string | null = null;
    let deptId: string | null = null;
    let eduId: string | null = null;
    let instId: string | null = null;
    let majorId: string | null = null;

    try {
      // Seed isolated master fixtures
      const office = await prisma.officeLocation.create({
        data: {
          name: `Test Office ${tag}`,
          address: 'Jl. Audit Simad',
          latitude: -6.2,
          longitude: 106.8,
          radiusMeter: 500,
          attendanceSettings: {
            create: {
              checkInStart: new Date('1970-01-01T00:00:00.000Z'),
              checkInEnd: new Date('1970-01-01T23:59:00.000Z'),
              checkOutStart: new Date('1970-01-01T00:00:00.000Z'),
              checkOutEnd: new Date('1970-01-01T23:59:00.000Z'),
              lateAfter: new Date('1970-01-01T23:59:00.000Z'),
              allowWeekend: true,
            },
          },
        },
      });
      officeId = office.id;
      attendanceService.invalidateOfficeCache();

      const dept = await prisma.department.create({
        data: { code: `DEPT_${tag}`, name: `Dept ${tag}`, isActive: true },
      });
      deptId = dept.id;

      const edu = await prisma.educationLevel.create({
        data: { code: `E_${tag.slice(-10)}`, name: `Edu ${tag}` },
      });
      eduId = edu.id;

      const inst = await prisma.institution.create({
        data: { name: `Inst ${tag}`, educationLevelId: edu.id },
      });
      instId = inst.id;

      const major = await prisma.institutionMajor.create({
        data: { name: `Major ${tag}`, institutionId: inst.id },
      });
      majorId = major.id;

      const todayStart = new Date(Date.now() - 2 * 86400_000);
      const todayEnd = new Date(Date.now() + 30 * 86400_000);

      // Create 100 active interns (1 used for 10x double-tap, 100 for burst)
      const COUNT = 100;
      for (let i = 0; i < COUNT; i++) {
        const uid = randomUUID();
        const pid = randomUUID();
        const iid = randomUUID();
        createdUserIds.push(uid);
        createdProfileIds.push(pid);
        createdInternshipIds.push(iid);
      }

      await prisma.user.createMany({
        data: createdUserIds.map((id, idx) => ({
          id,
          fullName: `Intern Stress ${idx}`,
          email: `stress_${tag}_${idx}@simad.local`,
          isActive: true,
          emailVerified: true,
        })),
      });

      await prisma.internProfile.createMany({
        data: createdProfileIds.map((id, idx) => ({
          id,
          userId: createdUserIds[idx],
          studentNumber: `NIM_${tag}_${idx}`,
          institutionId: inst.id,
          majorId: major.id,
          phone: `0812${String(idx).padStart(8, '0')}`,
        })),
      });

      await prisma.internship.createMany({
        data: createdInternshipIds.map((id, idx) => ({
          id,
          internProfileId: createdProfileIds[idx],
          departmentId: dept.id,
          officeLocationId: office.id,
          actualStartDate: todayStart,
          actualEndDate: todayEnd,
          status: InternshipStatus.ACTIVE,
          onboardingCompleted: true,
        })),
      });

      // Part A: 10x concurrent double-tap check-in for intern #0
      const doubleTapResults = await Promise.allSettled(
        Array.from({ length: 10 }, () =>
          attendanceService.checkIn(
            createdUserIds[0],
            { latitude: -6.2, longitude: 106.8, accuracy: 10 },
            { ipAddress: '127.0.0.1', userAgent: 'stress-test' },
          ),
        ),
      );
      const dtFulfilled = doubleTapResults.filter((r) => r.status === 'fulfilled');
      const dtRejected = doubleTapResults.filter((r) => r.status === 'rejected');
      expect(dtFulfilled.length).toBe(1);
      expect(dtRejected.length).toBe(9);

      const intern0Att = await prisma.attendance.findFirstOrThrow({
        where: { internshipId: createdInternshipIds[0] },
        include: { attendanceLogs: true },
      });
      expect(intern0Att.attendanceLogs.length).toBe(1);

      // Part B: 10x concurrent double-tap check-out for intern #0
      const checkOutDoubleTap = await Promise.allSettled(
        Array.from({ length: 10 }, () =>
          attendanceService.checkOut(
            createdUserIds[0],
            { latitude: -6.2, longitude: 106.8, accuracy: 10 },
            { ipAddress: '127.0.0.1', userAgent: 'stress-test' },
          ),
        ),
      );
      expect(checkOutDoubleTap.filter((r) => r.status === 'fulfilled').length).toBe(1);
      expect(checkOutDoubleTap.filter((r) => r.status === 'rejected').length).toBe(9);

      const intern0LogsAfterOut = await prisma.attendanceLog.count({
        where: { attendanceId: intern0Att.id },
      });
      expect(intern0LogsAfterOut).toBe(2); // exactly 1 CHECK_IN + 1 CHECK_OUT

      // Part C: 99 distinct interns bursting check-in concurrently (total 100 interns)
      const burstStart = performance.now();
      const burstResults = await Promise.allSettled(
        createdUserIds.slice(1).map((uid) =>
          attendanceService.checkIn(
            uid,
            { latitude: -6.2, longitude: 106.8, accuracy: 10 },
            { ipAddress: '127.0.0.1', userAgent: 'stress-test' },
          ),
        ),
      );
      const burstDurationMs = Math.round(performance.now() - burstStart);
      const burstSuccess = burstResults.filter((r) => r.status === 'fulfilled').length;
      const burstFailed = burstResults.filter((r) => r.status === 'rejected');
      if (burstFailed.length > 0) {
        console.error('Burst failures:', burstFailed.slice(0, 3));
      }
      expect(burstSuccess).toBe(99);
      console.log(`[BENCHMARK] 99-user concurrent check-in burst completed in ${burstDurationMs}ms`);

      const totalLogs = await prisma.attendanceLog.count({
        where: { attendance: { internshipId: { in: createdInternshipIds } } },
      });
      // intern #0 has 2 logs (in+out) + 99 interns with 1 log each = 101
      expect(totalLogs).toBe(101);
    } finally {
      (calendarService as any).getDayStatus = origGetDayStatus;
      (attendanceService as any).validateTimeWindow = origValidateWindow;

      // Cleanup all test rows cleanly
      await prisma.attendanceLog.deleteMany({
        where: { attendance: { internshipId: { in: createdInternshipIds } } },
      });
      await prisma.attendanceViolation.deleteMany({
        where: { attendance: { internshipId: { in: createdInternshipIds } } },
      });
      await prisma.attendance.deleteMany({
        where: { internshipId: { in: createdInternshipIds } },
      });
      await prisma.internship.deleteMany({
        where: { id: { in: createdInternshipIds } },
      });
      await prisma.internProfile.deleteMany({
        where: { id: { in: createdProfileIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
      if (majorId) await prisma.institutionMajor.delete({ where: { id: majorId } }).catch(() => {});
      if (instId) await prisma.institution.delete({ where: { id: instId } }).catch(() => {});
      if (eduId) await prisma.educationLevel.delete({ where: { id: eduId } }).catch(() => {});
      if (deptId) await prisma.department.delete({ where: { id: deptId } }).catch(() => {});
      if (officeId) {
        await prisma.attendanceSetting.deleteMany({ where: { officeLocationId: officeId } });
        await prisma.officeLocation.delete({ where: { id: officeId } }).catch(() => {});
      }
      attendanceService.invalidateOfficeCache();
    }
  });

  // ── C6: NotificationService.send() & markAllAsRead() ──────────────
  it('C6: sends personal notification without 403 and handles concurrent markAllAsRead without P2002', async () => {
    const tag = `notif_${Date.now()}_${randomUUID().slice(0, 6)}`;
    const sender = await prisma.user.create({
      data: {
        fullName: 'Sender Admin',
        email: `sender_${tag}@simad.local`,
        isActive: true,
        emailVerified: true,
      },
    });
    const recipient = await prisma.user.create({
      data: {
        fullName: 'Recipient Intern',
        email: `recip_${tag}@simad.local`,
        isActive: true,
        emailVerified: true,
      },
    });

    const createdNotifIds: string[] = [];
    try {
      // Personal notification must succeed (previously threw 403!)
      const personal = await notificationService.send(sender.id, {
        userIds: [recipient.id],
        typeCode: `TEST_PERSONAL_${tag}`,
        title: 'Personal Notice',
        message: 'Halo intern',
        isBroadcast: false,
      });
      createdNotifIds.push(personal.id);
      expect(personal.id).toBeTruthy();
      expect(personal.title).toBe('Personal Notice');
      expect(personal.isBroadcast).toBe(false);

      // Broadcast notification
      const broadcast = await notificationService.send(sender.id, {
        typeCode: `TEST_BCAST_${tag}`,
        title: 'Broadcast Notice',
        message: 'Pengumuman bersama',
        isBroadcast: true,
      });
      createdNotifIds.push(broadcast.id);

      // Concurrent markAllAsRead (5x simultaneous) -> 0 P2002 crashes
      const results = await Promise.all(
        Array.from({ length: 5 }, () => notificationService.markAllAsRead(recipient.id)),
      );
      expect(results.length).toBe(5);
    } finally {
      await prisma.notificationRead.deleteMany({
        where: {
          OR: [{ userId: recipient.id }, { notificationId: { in: createdNotifIds } }],
        },
      });
      await prisma.notification.deleteMany({ where: { id: { in: createdNotifIds } } });
      await prisma.notificationType.deleteMany({
        where: { code: { in: [`TEST_PERSONAL_${tag}`, `TEST_BCAST_${tag}`] } },
      });
      await prisma.user.deleteMany({ where: { id: { in: [sender.id, recipient.id] } } });
    }
  });

  // ── H4: Application approve vs reject concurrent race ─────────────
  it('H4: serializes concurrent approve and reject on the same application without split state', async () => {
    const tag = `apprace_${Date.now()}_${randomUUID().slice(0, 6)}`;
    const supRole = await prisma.role.upsert({
      where: { code: 'supervisor' },
      update: {},
      create: { code: 'supervisor', name: 'Supervisor' },
    });

    const hrUser = await prisma.user.create({
      data: { fullName: 'HR Test', email: `hr_${tag}@simad.local`, isActive: true },
    });
    const supUser = await prisma.user.create({
      data: {
        fullName: 'Sup Test',
        email: `sup_${tag}@simad.local`,
        isActive: true,
        userRoles: { create: { roleId: supRole.id } },
      },
    });
    const internUser = await prisma.user.create({
      data: { fullName: 'Intern Test', email: `int_${tag}@simad.local`, isActive: true },
    });
    const edu = await prisma.educationLevel.create({
      data: { code: `E_${tag.slice(-10)}`, name: `Edu ${tag}` },
    });
    const inst = await prisma.institution.create({
      data: { name: `Inst ${tag}`, educationLevelId: edu.id },
    });
    const major = await prisma.institutionMajor.create({
      data: { name: `Major ${tag}`, institutionId: inst.id },
    });
    const dept = await prisma.department.create({
      data: { code: `DEPT_${tag}`, name: `Dept ${tag}`, isActive: true },
    });
    const office = await prisma.officeLocation.create({
      data: { name: `Office ${tag}`, latitude: -6.2, longitude: 106.8, radiusMeter: 100 },
    });
    const file = await prisma.file.create({
      data: { originalName: 'surat.pdf', fileName: 'surat.pdf', mimeType: 'application/pdf' },
    });
    const profile = await prisma.internProfile.create({
      data: {
        userId: internUser.id,
        studentNumber: `NIM_${tag}`,
        institutionId: inst.id,
        majorId: major.id,
        phone: `0819${Date.now().toString().slice(-8)}`,
      },
    });
    const appRecord = await prisma.internshipApplication.create({
      data: {
        internProfileId: profile.id,
        applicationNumber: `APP-${tag}`,
        introductionLetterFileId: file.id,
        requestedStartDate: new Date('2026-09-01T00:00:00.000Z'),
        requestedEndDate: new Date('2026-11-01T00:00:00.000Z'),
        officeLocationId: office.id,
        status: ApplicationStatus.SUBMITTED,
      },
    });

    try {
      const [approveRes, rejectRes] = await Promise.allSettled([
        applicationService.approve(appRecord.id, hrUser.id, {
          departmentId: dept.id,
          officeLocationId: office.id,
          supervisorId: supUser.id,
          actualStartDate: '2026-09-01',
          actualEndDate: '2026-11-01',
        }),
        applicationService.reject(appRecord.id, hrUser.id, {
          reason: 'Rejected concurrently',
        }),
      ]);

      const successes = [approveRes, rejectRes].filter((r) => r.status === 'fulfilled');
      const failures = [approveRes, rejectRes].filter((r) => r.status === 'rejected');
      expect(successes.length).toBe(1);
      expect(failures.length).toBe(1);

      // Verify invariant: REJECTED must NEVER coexist with a created Internship!
      const finalApp = await prisma.internshipApplication.findUniqueOrThrow({
        where: { id: appRecord.id },
        include: { internship: true },
      });
      if (finalApp.status === ApplicationStatus.REJECTED) {
        expect(finalApp.internship).toBeNull();
      } else {
        expect(finalApp.status).toBe(ApplicationStatus.APPROVED);
        expect(finalApp.internship).not.toBeNull();
      }
    } finally {
      const createdInternship = await prisma.internship.findUnique({
        where: { applicationId: appRecord.id },
      });
      if (createdInternship) {
        await prisma.supervisorAssignment.deleteMany({ where: { internshipId: createdInternship.id } });
        await prisma.onboardingHistory.deleteMany({ where: { internshipId: createdInternship.id } });
        await prisma.internshipStatusHistory.deleteMany({ where: { internshipId: createdInternship.id } });
        await prisma.internship.delete({ where: { id: createdInternship.id } });
      }
      await prisma.internshipApplication.delete({ where: { id: appRecord.id } }).catch(() => {});
      await prisma.internProfile.delete({ where: { id: profile.id } }).catch(() => {});
      await prisma.file.delete({ where: { id: file.id } }).catch(() => {});
      await prisma.officeLocation.delete({ where: { id: office.id } }).catch(() => {});
      await prisma.department.delete({ where: { id: dept.id } }).catch(() => {});
      await prisma.institutionMajor.delete({ where: { id: major.id } }).catch(() => {});
      await prisma.institution.delete({ where: { id: inst.id } }).catch(() => {});
      await prisma.educationLevel.delete({ where: { id: edu.id } }).catch(() => {});
      await prisma.userRole.deleteMany({ where: { userId: supUser.id } });
      await prisma.user.deleteMany({
        where: { id: { in: [hrUser.id, supUser.id, internUser.id] } },
      });
    }
  });

  // ── H5 & H6: Dashboard Supervisor Count + Route Ordering ──────────
  it('H5 & H6: counts lowercase supervisor role accurately and routes GET /supervisors/internships cleanly', async () => {
    const tag = `sup_route_${Date.now()}_${randomUUID().slice(0, 6)}`;
    const supRole = await prisma.role.upsert({
      where: { code: 'supervisor' },
      update: {},
      create: { code: 'supervisor', name: 'Supervisor' },
    });

    const supUser = await prisma.user.create({
      data: {
        fullName: 'Supervisor Route Test',
        email: `suproute_${tag}@simad.local`,
        isActive: true,
        emailVerified: true,
        userRoles: { create: { roleId: supRole.id } },
      },
    });

    try {
      // H5: HR dashboard totalSupervisors must be >= 1 (previously always 0!)
      const hrDash = await dashboardService.getHrDashboard();
      expect(hrDash.totalSupervisors).toBeGreaterThanOrEqual(1);

      // H6: GET /api/v1/supervisors/internships must return 200 (previously 422 UUID validation error!)
      const token = signAccessToken({
        id: supUser.id,
        email: supUser.email,
        fullName: supUser.fullName,
      });

      const res = await app.handle(
        new Request('http://localhost/api/v1/supervisors/internships?status=ACTIVE', {
          method: 'GET',
          headers: {
            'x-internal-api-key': INTERNAL_API_KEY,
            Authorization: `Bearer ${token}`,
          },
        }),
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as { status: number; data: Record<string, unknown> };
      expect(body.status).toBe(200);
      expect(body.data).toHaveProperty('total');
      expect(body.data).toHaveProperty('intern');
    } finally {
      invalidateAuthUserCache(supUser.id);
      await prisma.userRole.deleteMany({ where: { userId: supUser.id } });
      await prisma.user.delete({ where: { id: supUser.id } }).catch(() => {});
    }
  });
});
