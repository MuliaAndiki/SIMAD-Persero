import { describe, expect, it } from 'bun:test';
import prisma from '../../prisma/client';
import attendanceService from '../services/attendance.service';
import dashboardService from '../services/dashboard.service';
import { getWibTodayRange } from '../utils/date.util';
import { addDaysUtc } from '../utils/duration.util';

describe('Intern PENDING Status — Attendance & History Lock + Auto-Start on Start Date', () => {
  it('blocks attendance & history endpoints with 403 while PENDING before start date, and auto-activates when start date arrives (WIB)', async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const { todayDate } = getWibTodayRange();
    const futureStart = addDaysUtc(todayDate, 5);
    const futureEnd = addDaysUtc(todayDate, 65);

    const user = await prisma.user.create({
      data: {
        fullName: 'Intern Pending Lock',
        email: `pending-lock-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
      },
    });
    const institution = await prisma.institution.create({
      data: { name: `Univ Pending ${suffix}`, shortName: `UP-${suffix.slice(-5)}` },
    });
    const major = await prisma.institutionMajor.create({
      data: { name: `TI Pending ${suffix}`, institutionId: institution.id },
    });
    const dept = await prisma.department.create({
      data: { code: `PND-${suffix.slice(-5)}`, name: 'Divisi Uji Pending', isActive: true },
    });
    const office = await prisma.officeLocation.create({
      data: {
        name: `Kantor Pending ${suffix.slice(-4)}`,
        latitude: 5.5483,
        longitude: 95.3238,
        radiusMeter: 200,
      },
    });
    const profile = await prisma.internProfile.create({
      data: {
        userId: user.id,
        institutionId: institution.id,
        majorId: major.id,
        studentNumber: `NIMP-${suffix.slice(-5)}`,
        phone: '081234500000',
      },
    });
    const internship = await prisma.internship.create({
      data: {
        internProfileId: profile.id,
        departmentId: dept.id,
        officeLocationId: office.id,
        actualStartDate: futureStart,
        actualEndDate: futureEnd,
        status: 'PENDING',
        onboardingCompleted: false,
      },
    });

    try {
      // 1. Sebelum tanggal masuk: status dashboard tetap PENDING
      const dashBefore = await dashboardService.getInternDashboard(user.id);
      expect(dashBefore.internship?.status).toBe('PENDING');

      // Seluruh endpoint absensi & riwayat wajib menolak 403 dengan pesan PENDING
      await expect(attendanceService.getToday(user.id)).rejects.toThrow('PENDING');
      await expect(attendanceService.getMyAttendance(user.id, { page: 1, limit: 10 })).rejects.toThrow(
        'PENDING',
      );
      await expect(attendanceService.getSummary(user.id, {})).rejects.toThrow('PENDING');
      await expect(
        attendanceService.checkIn(
          user.id,
          {
            latitude: 5.5483,
            longitude: 95.3238,
            accuracy: 10,
            deviceId: 'test-device',
            fakeGpsDetected: false,
          },
          { ipAddress: '127.0.0.1', userAgent: 'bun-test' },
        ),
      ).rejects.toThrow('PENDING');
      await expect(
        attendanceService.checkOut(
          user.id,
          {
            latitude: 5.5483,
            longitude: 95.3238,
            accuracy: 10,
          },
          { ipAddress: '127.0.0.1', userAgent: 'bun-test' },
        ),
      ).rejects.toThrow('PENDING');

      // 2. Tanggal masuk tiba hari ini (WIB): otomatis berubah PENDING -> ACTIVE
      await prisma.internship.update({
        where: { id: internship.id },
        data: {
          actualStartDate: todayDate,
          actualEndDate: addDaysUtc(todayDate, 14),
        },
      });

      const dashOnStartDay = await dashboardService.getInternDashboard(user.id);
      expect(dashOnStartDay.internship?.status).toBe('ACTIVE');

      // Absensi & riwayat sekarang langsung dapat diakses
      const todayRes = await attendanceService.getToday(user.id);
      expect(todayRes.internshipId).toBe(internship.id);

      const historyRes = await attendanceService.getMyAttendance(user.id, { page: 1, limit: 20 });
      expect(historyRes.data.length).toBeGreaterThan(0);

      const statusHistory = await prisma.internshipStatusHistory.findFirst({
        where: { internshipId: internship.id, newStatus: 'ACTIVE' },
      });
      expect(statusHistory).not.toBeNull();
    } finally {
      await prisma.attendance.deleteMany({ where: { internshipId: internship.id } });
      await prisma.internshipStatusHistory.deleteMany({ where: { internshipId: internship.id } });
      await prisma.internship.deleteMany({ where: { id: internship.id } });
      await prisma.internProfile.deleteMany({ where: { id: profile.id } });
      await prisma.officeLocation.deleteMany({ where: { id: office.id } });
      await prisma.department.deleteMany({ where: { id: dept.id } });
      await prisma.institutionMajor.deleteMany({ where: { id: major.id } });
      await prisma.institution.deleteMany({ where: { id: institution.id } });
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });
});
