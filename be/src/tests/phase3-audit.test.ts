import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'bun:test';
import bcryptjs from 'bcryptjs';
import {
  DEFAULT_ATTENDANCE_HOURS,
  DEFAULT_ATTENDANCE_TIME_DATES,
  DEFAULT_LATE_AFTER_MINUTES,
  parseTimeStringToDate,
} from '@/constants/attendance.constants';
import authService from '@/services/auth.service';
import cleanupService from '@/services/cleanup.service';
import dashboardService from '@/services/dashboard.service';
import officeService from '@/services/office.service';
import userService from '@/services/user.service';
import { signEmailToken } from '@/utils/auth.util';
import { buildWibMonthWindow, getWibMonthRange, getWibParts } from '@/utils/date.util';
import prisma from '../../prisma/client';

describe('Phase 3 Audit Remediation — Queries, WIB Dates, Defaults, Security & Cleanup', () => {
  it('M2: aggregates dashboard charts via SQL without loading raw rows & validates office departments in batch', async () => {
    const charts = await dashboardService.getCharts();
    expect(charts.attendanceTrend.length).toBe(6);
    expect(charts.internshipTrend.length).toBe(6);
    expect(Array.isArray(charts.departmentDistribution)).toBe(true);
    for (const point of charts.attendanceTrend) {
      expect(typeof point.present).toBe('number');
      expect(typeof point.late).toBe('number');
      expect(typeof point.invalid).toBe('number');
    }

    // Batch department validation rejects unknown UUID cleanly without creating office
    const fakeDeptId = randomUUID();
    await expect(
      officeService.create({
        name: `Test Invalid Dept Office ${Date.now()}`,
        latitude: 5.5577,
        longitude: 95.3222,
        radiusMeter: 100,
        departmentIds: [fakeDeptId, fakeDeptId],
      }),
    ).rejects.toThrow('Department not found');
  });

  it('M3: exposes consistent centralized attendance default hours', () => {
    expect(DEFAULT_ATTENDANCE_HOURS.checkInStart).toBe('06:00');
    expect(DEFAULT_ATTENDANCE_HOURS.checkInEnd).toBe('10:00');
    expect(DEFAULT_ATTENDANCE_HOURS.lateAfter).toBe('08:00');
    expect(DEFAULT_ATTENDANCE_HOURS.checkOutStart).toBe('16:00');
    expect(DEFAULT_ATTENDANCE_HOURS.checkOutEnd).toBe('20:00');
    expect(DEFAULT_LATE_AFTER_MINUTES).toBe(480);
    expect(DEFAULT_ATTENDANCE_TIME_DATES.lateAfter.getUTCHours()).toBe(8);
    expect(DEFAULT_ATTENDANCE_TIME_DATES.lateAfter.getUTCMinutes()).toBe(0);
    expect(parseTimeStringToDate('07:45')?.toISOString()).toBe('1970-01-01T07:45:00.000Z');
  });

  it('M4: computes WIB month ranges and labels accurately across UTC midnight boundaries', () => {
    // 2026-03-31 18:30:00 UTC === 2026-04-01 01:30:00 WIB (bulan April, bukan Maret!)
    const boundary = new Date('2026-03-31T18:30:00.000Z');
    const parts = getWibParts(boundary);
    expect(parts.year).toBe(2026);
    expect(parts.month).toBe(4);
    expect(parts.day).toBe(1);
    expect(parts.hours).toBe(1);
    expect(parts.minutes).toBe(30);
    expect(parts.dateStr).toBe('2026-04-01');

    const aprilRange = getWibMonthRange(undefined, undefined, boundary);
    expect(aprilRange.startDateStr).toBe('2026-04-01');
    expect(aprilRange.endDateStr).toBe('2026-04-30');
    expect(aprilRange.startUtc.toISOString()).toBe('2026-03-31T17:00:00.000Z');

    // Leap year vs non-leap year February
    expect(getWibMonthRange(2024, 2).endDateStr).toBe('2024-02-29');
    expect(getWibMonthRange(2026, 2).endDateStr).toBe('2026-02-28');

    const win = buildWibMonthWindow(6, boundary);
    expect(win.labels).toEqual(['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04']);
    expect(win.startDateStr).toBe('2025-11-01');
    expect(win.endDateStr).toBe('2026-04-30');
  });

  it('M6: revokes refresh tokens on UserService.changePassword and blocks Magic Link replay & race', async () => {
    authService.clearConsumedEmailTokens();
    const suffix = randomUUID().slice(0, 8);
    const email = `phase3-m6-${suffix}@simad.test`;
    const oldPassword = 'OldPassword@123';
    const newPassword = 'NewPassword@456';
    const hashedPassword = await bcryptjs.hash(oldPassword, 10);

    const user = await prisma.user.create({
      data: {
        fullName: 'Phase3 Security Test',
        email,
        password: hashedPassword,
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
    });

    try {
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          token: `rt-before-change-${suffix}`,
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });

      // 1. UserService.changePassword harus mencabut semua refresh token aktif
      await userService.changePassword(user.id, { oldPassword, newPassword });
      const activeTokens = await prisma.refreshToken.count({
        where: { userId: user.id, revokedAt: null },
      });
      expect(activeTokens).toBe(0);

      // 2. Magic Link single-use sequential replay ditolak
      const magicToken1 = signEmailToken(
        { id: user.id, email: user.email, fullName: user.fullName },
        'magic-link',
      );
      const firstLogin = await authService.verifyMagicLink(magicToken1);
      expect(firstLogin.accessToken).toBeTruthy();

      await expect(authService.verifyMagicLink(magicToken1)).rejects.toThrow(
        'Token has already been used',
      );

      // 3. Magic Link concurrent race (5 panggilan paralel dengan token yang sama): tepat 1 sukses
      const magicToken2 = signEmailToken(
        { id: user.id, email: user.email, fullName: user.fullName },
        'magic-link',
      );
      const raceResults = await Promise.allSettled(
        Array.from({ length: 5 }, () => authService.verifyMagicLink(magicToken2)),
      );
      const fulfilled = raceResults.filter((r) => r.status === 'fulfilled');
      const rejected = raceResults.filter((r) => r.status === 'rejected');
      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(4);
    } finally {
      await prisma.refreshToken.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
      authService.clearConsumedEmailTokens();
    }
  });

  it('L2: permanently deletes inactive user with AuditLog, ActivityLog, and PushSubscription without FK error', async () => {
    const suffix = randomUUID().slice(0, 8);
    const ancientDeletedAt = new Date('2010-01-01T00:00:00.000Z');
    const user = await prisma.user.create({
      data: {
        fullName: 'Phase3 Cleanup Target',
        email: `phase3-cleanup-${suffix}@simad.test`,
        isActive: false,
        deletedAt: ancientDeletedAt,
      },
    });

    const audit = await prisma.auditLog.create({
      data: {
        userId: user.id,
        module: 'TEST_CLEANUP',
        action: 'SOFT_DELETE',
        tableName: 'users',
        recordId: user.id,
      },
    });
    const activity = await prisma.activityLog.create({
      data: {
        userId: user.id,
        activity: 'TEST_ACTIVITY',
        description: 'Temporary phase 3 cleanup test',
      },
    });
    await prisma.pushSubscription.create({
      data: {
        userId: user.id,
        endpoint: `https://push.simad.test/sub-${suffix}`,
        p256dh: 'test-p256dh',
        auth: 'test-auth',
      },
    });

    try {
      // Gunakan gracePeriodDays = 3650 (10 tahun) agar hanya user uji tahun 2010 yang tersentuh
      const res = await cleanupService.deleteInactiveUsers(3650);
      expect(res.deletedUsers.some((u) => u.id === user.id)).toBe(true);

      const deletedUser = await prisma.user.findUnique({ where: { id: user.id } });
      expect(deletedUser).toBeNull();

      // Jejak audit & activity tetap tersimpan dengan userId = null
      const preservedAudit = await prisma.auditLog.findUnique({ where: { id: audit.id } });
      expect(preservedAudit).not.toBeNull();
      expect(preservedAudit?.userId).toBeNull();

      const preservedActivity = await prisma.activityLog.findUnique({
        where: { id: activity.id },
      });
      expect(preservedActivity).not.toBeNull();
      expect(preservedActivity?.userId).toBeNull();
    } finally {
      await prisma.auditLog.deleteMany({ where: { id: audit.id } });
      await prisma.activityLog.deleteMany({ where: { id: activity.id } });
      await prisma.pushSubscription.deleteMany({ where: { userId: user.id } });
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });
});
