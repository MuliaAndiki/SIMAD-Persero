import { randomUUID } from 'node:crypto';
import { describe, expect, it, spyOn } from 'bun:test';
import authService from '@/services/auth.service';
import receptionistService from '@/services/receptionist.service';
import supervisorService from '@/services/supervisor.service';
import prisma from '../../prisma/client';

describe('Staff Account Creation — Password Policy & Bypass Email Verification', () => {
  it('enforces password policy and bypassEmailVerification toggle for Supervisor accounts', async () => {
    const suffix = randomUUID().slice(0, 8);
    const strongPassword = `Mentor@${suffix}9`;
    const createdUserIds: string[] = [];

    const admin = await prisma.user.create({
      data: {
        fullName: `HR Actor ${suffix}`,
        email: `hr-actor-sup-${suffix}@simad.test`,
        isActive: true,
        emailVerified: true,
      },
    });
    const office = await prisma.officeLocation.create({
      data: { name: `Staff Office Sup ${suffix}` },
    });
    const department = await prisma.department.create({
      data: { code: `DEP-SUP-${suffix}`, name: `Dept Sup ${suffix}` },
    });

    const emailSpy = spyOn(authService, 'sendVerifyEmail').mockResolvedValue(undefined);

    try {
      // 1. Password lemah wajib ditolak 400
      await expect(
        supervisorService.createAccount(admin.id, {
          fullName: 'Weak Mentor',
          email: `weak-sup-${suffix}@simad.test`,
          departmentId: department.id,
          officeId: office.id,
          password: 'password123',
          bypassEmailVerification: true,
        }),
      ).rejects.toThrow('Password');

      // 2. Bypass ON: langsung emailVerified=true, tanpa kirim email, dan bisa langsung login
      const dummyEmail = `dummy-mentor-${suffix}@dummy.local`;
      const bypassed = await supervisorService.createAccount(admin.id, {
        fullName: 'Dummy Mentor',
        email: dummyEmail,
        departmentId: department.id,
        officeId: office.id,
        password: strongPassword,
        bypassEmailVerification: true,
      });
      createdUserIds.push(bypassed.id);
      expect(bypassed.emailVerified).toBe(true);
      expect(emailSpy).toHaveBeenCalledTimes(0);

      const loginSession = await authService.login(dummyEmail, strongPassword);
      expect(loginSession.accessToken).toBeTruthy();

      // 3. Bypass OFF: emailVerified=false, memicu sendVerifyEmail, login ditolak 403 sampai diverifikasi
      const unverifiedEmail = `real-mentor-${suffix}@simad.test`;
      const unverified = await supervisorService.createAccount(admin.id, {
        fullName: 'Real Mentor',
        email: unverifiedEmail,
        departmentId: department.id,
        officeId: office.id,
        password: strongPassword,
        bypassEmailVerification: false,
      });
      createdUserIds.push(unverified.id);
      expect(unverified.emailVerified).toBe(false);
      expect(emailSpy).toHaveBeenCalledTimes(1);
      expect(emailSpy).toHaveBeenCalledWith(unverifiedEmail);

      await expect(authService.login(unverifiedEmail, strongPassword)).rejects.toThrow(
        'Email not verified',
      );

      // 4. Mode Edit: HR dapat mem-bypass verifikasi email akun lama via updateAccount
      const updated = await supervisorService.updateAccount(admin.id, unverified.id, {
        emailVerified: true,
      });
      expect(updated.emailVerified).toBe(true);
      const loginAfterBypass = await authService.login(unverifiedEmail, strongPassword);
      expect(loginAfterBypass.accessToken).toBeTruthy();
    } finally {
      emailSpy.mockRestore();
      if (createdUserIds.length > 0) {
        await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.auditLog.deleteMany({ where: { recordId: { in: createdUserIds } } });
        await prisma.userRole.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
      await prisma.department.deleteMany({ where: { id: department.id } });
      await prisma.officeLocation.deleteMany({ where: { id: office.id } });
      await prisma.user.deleteMany({ where: { id: admin.id } });
    }
  });

  it('enforces password policy and bypassEmailVerification toggle for Receptionist accounts', async () => {
    const suffix = randomUUID().slice(0, 8);
    const strongPassword = `Resep@${suffix}7`;
    const createdUserIds: string[] = [];

    const admin = await prisma.user.create({
      data: {
        fullName: `HR Actor Rec ${suffix}`,
        email: `hr-actor-rec-${suffix}@simad.test`,
        isActive: true,
        emailVerified: true,
      },
    });
    const office = await prisma.officeLocation.create({
      data: { name: `Staff Office Rec ${suffix}` },
    });

    const emailSpy = spyOn(authService, 'sendVerifyEmail').mockResolvedValue(undefined);

    try {
      // 1. Password lemah wajib ditolak 400
      await expect(
        receptionistService.createAccount(admin.id, {
          fullName: 'Weak Rec',
          email: `weak-rec-${suffix}@simad.test`,
          officeId: office.id,
          password: 'Password123', // kurang simbol
          bypassEmailVerification: true,
        }),
      ).rejects.toThrow('karakter khusus');

      // 2. Bypass ON: langsung aktif & bisa login dengan email dummy
      const dummyEmail = `dummy-resep-${suffix}@dummy.local`;
      const bypassed = await receptionistService.createAccount(admin.id, {
        fullName: 'Dummy Resepsionis',
        email: dummyEmail,
        officeId: office.id,
        password: strongPassword,
        bypassEmailVerification: true,
      });
      createdUserIds.push(bypassed.id);
      expect(bypassed.emailVerified).toBe(true);
      expect(emailSpy).toHaveBeenCalledTimes(0);

      const session = await authService.login(dummyEmail, strongPassword);
      expect(session.accessToken).toBeTruthy();

      // 3. Bypass OFF: emailVerified=false + memicu sendVerifyEmail
      const realEmail = `real-resep-${suffix}@simad.test`;
      const unverified = await receptionistService.createAccount(admin.id, {
        fullName: 'Real Resepsionis',
        email: realEmail,
        officeId: office.id,
        password: strongPassword,
        bypassEmailVerification: false,
      });
      createdUserIds.push(unverified.id);
      expect(unverified.emailVerified).toBe(false);
      expect(emailSpy).toHaveBeenCalledTimes(1);
      expect(emailSpy).toHaveBeenCalledWith(realEmail);

      await expect(authService.login(realEmail, strongPassword)).rejects.toThrow(
        'Email not verified',
      );
    } finally {
      emailSpy.mockRestore();
      if (createdUserIds.length > 0) {
        await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.auditLog.deleteMany({ where: { recordId: { in: createdUserIds } } });
        await prisma.userRole.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
      await prisma.officeLocation.deleteMany({ where: { id: office.id } });
      await prisma.user.deleteMany({ where: { id: admin.id } });
    }
  });
});
