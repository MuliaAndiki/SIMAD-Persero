import { describe, expect, it, spyOn } from 'bun:test';
import prisma from '../../prisma/client';
import applicationService from '../services/application.service';
import { emailService } from '../services/email.service';
import quotaService from '../services/quota.service';
import {
  calculateLockedEndDate,
  extractRequestedDuration,
  formatIsoDateUtc,
} from '../utils/duration.util';

describe('Locked Internship Duration & Quota Occupant Schedule Sidebar API', () => {
  it('computes locked end dates accurately for calendar months, month-end clamping, and custom day durations', () => {
    const durMonths = extractRequestedDuration('2026-08-01', '2026-10-01');
    expect(durMonths?.unit).toBe('months');
    expect(durMonths?.value).toBe(2);
    expect(durMonths?.label).toBe('2 Bulan');

    const shifted = calculateLockedEndDate('2026-09-15', '2026-08-01', '2026-10-01');
    expect(shifted ? formatIsoDateUtc(shifted) : null).toBe('2026-11-15');

    // Clamp akhir bulan: 31 Des 2026 + 2 bulan = 28 Feb 2027 (tidak overflow ke Maret)
    const clamped = calculateLockedEndDate('2026-12-31', '2026-08-01', '2026-10-01');
    expect(clamped ? formatIsoDateUtc(clamped) : null).toBe('2027-02-28');

    // Durasi non-bulan (45 hari) tetap terkunci 45 hari
    const durDays = extractRequestedDuration('2026-08-01', '2026-09-15');
    expect(durDays?.unit).toBe('days');
    expect(durDays?.value).toBe(45);
    const shiftedDays = calculateLockedEndDate('2026-09-01', '2026-08-01', '2026-09-15');
    expect(shiftedDays ? formatIsoDateUtc(shiftedDays) : null).toBe('2026-10-16');
  });

  it('enforces locked duration on approve() and returns ordered occupants + conflict-free nextAvailableDate on quota availability', async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const emailSpy = spyOn(emailService, 'sendEmail').mockResolvedValue(undefined);

    const hrAdmin = await prisma.user.create({
      data: {
        fullName: 'HR Quota Schedule Tester',
        email: `hr-qs-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
      },
    });
    const supervisorRole = await prisma.role.findFirst({ where: { code: 'supervisor' } });
    if (!supervisorRole) throw new Error('Role supervisor tidak ditemukan');

    const supervisor = await prisma.user.create({
      data: {
        fullName: 'Mentor Quota Schedule',
        email: `sup-qs-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
        userRoles: { create: { roleId: supervisorRole.id, assignedById: hrAdmin.id } },
      },
    });

    const internExisting1 = await prisma.user.create({
      data: {
        fullName: 'Andi Peserta Aktif',
        email: `andi-qs-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
      },
    });
    const internExisting2 = await prisma.user.create({
      data: {
        fullName: 'Rina Peserta Terjadwal',
        email: `rina-qs-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
      },
    });
    const internApplicant = await prisma.user.create({
      data: {
        fullName: 'Dina Pelamar Baru',
        email: `dina-qs-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
      },
    });

    const institution = await prisma.institution.create({
      data: { name: `Univ QS ${suffix}`, shortName: `UQS-${suffix.slice(-5)}` },
    });
    const major = await prisma.institutionMajor.create({
      data: { name: `TI QS ${suffix}`, institutionId: institution.id },
    });
    const skill = await prisma.skill.create({
      data: { name: `Skill QS ${suffix}`, category: 'Technical' },
    });

    const deptIt = await prisma.department.create({
      data: { code: `QIT-${suffix.slice(-5)}`, name: 'Departemen TI', isActive: true },
    });
    const deptHr = await prisma.department.create({
      data: { code: `QHR-${suffix.slice(-5)}`, name: 'Departemen SDM', isActive: true },
    });
    const office = await prisma.officeLocation.create({
      data: { name: `Kantor QS ${suffix.slice(-4)}`, address: 'Jl. Uji Kuota No. 1' },
    });

    const quota = await prisma.internshipQuota.create({
      data: {
        officeLocationId: office.id,
        totalCapacity: 3,
        isActive: true,
        createdBy: hrAdmin.id,
        departmentAllocations: {
          create: [
            { departmentId: deptIt.id, capacity: 1 },
            { departmentId: deptHr.id, capacity: 2 },
          ],
        },
      },
    });

    const profile1 = await prisma.internProfile.create({
      data: {
        userId: internExisting1.id,
        institutionId: institution.id,
        majorId: major.id,
        studentNumber: `NIM1-${suffix.slice(-5)}`,
        phone: '081111111111',
      },
    });
    const profile2 = await prisma.internProfile.create({
      data: {
        userId: internExisting2.id,
        institutionId: institution.id,
        majorId: major.id,
        studentNumber: `NIM2-${suffix.slice(-5)}`,
        phone: '082222222222',
      },
    });
    const profileApplicant = await prisma.internProfile.create({
      data: {
        userId: internApplicant.id,
        institutionId: institution.id,
        majorId: major.id,
        studentNumber: `NIM3-${suffix.slice(-5)}`,
        phone: '083333333333',
        profileSkills: { create: { skillId: skill.id } },
      },
    });

    // Dua anak magang di Dept TI (kapasitas 1) secara berurutan:
    // 1) Andi (ACTIVE): 2026-10-01 -> 2026-12-31
    // 2) Rina (PENDING): 2027-01-05 -> 2027-03-05 (Jumat)
    // Sehingga rentang 2026-12-10..2027-02-10 penuh di Dept TI, dan tanggal aman berikutnya
    // harus melewati Andi DAN Rina -> Senin, 2027-03-08!
    const existingInternships = await Promise.all([
      prisma.internship.create({
        data: {
          internProfileId: profile1.id,
          departmentId: deptIt.id,
          officeLocationId: office.id,
          quotaId: quota.id,
          actualStartDate: new Date('2026-10-01T00:00:00.000Z'),
          actualEndDate: new Date('2026-12-31T00:00:00.000Z'),
          status: 'ACTIVE',
        },
      }),
      prisma.internship.create({
        data: {
          internProfileId: profile2.id,
          departmentId: deptIt.id,
          officeLocationId: office.id,
          quotaId: quota.id,
          actualStartDate: new Date('2027-01-05T00:00:00.000Z'),
          actualEndDate: new Date('2027-03-05T00:00:00.000Z'),
          status: 'PENDING',
        },
      }),
    ]);

    const cvFile = await prisma.file.create({
      data: {
        originalName: 'cv-dina.pdf',
        fileName: `cv-dina-${suffix}.pdf`,
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: BigInt(1024),
        storageProvider: 'r2',
        url: `cv/cv-dina-${suffix}.pdf`,
        uploadedById: internApplicant.id,
      },
    });
    const letterFile = await prisma.file.create({
      data: {
        originalName: 'surat-dina.pdf',
        fileName: `surat-dina-${suffix}.pdf`,
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: BigInt(2048),
        storageProvider: 'r2',
        url: `surat-pengantar/surat-dina-${suffix}.pdf`,
        uploadedById: internApplicant.id,
      },
    });

    let createdAppId: string | null = null;
    let approvedInternshipId: string | null = null;

    try {
      // 1. Cek availability dengan includeOccupants=true untuk Dept TI pada 2026-12-10..2027-02-10
      const availIt = await quotaService.checkAvailability({
        officeLocationId: office.id,
        departmentId: deptIt.id,
        startDate: '2026-12-10',
        endDate: '2027-02-10',
        includeOccupants: true,
      });

      expect(availIt.totalCapacity).toBe(3);
      expect(availIt.totalOccupied).toBe(2);
      expect(availIt.totalAvailable).toBe(1);
      expect(availIt.hasDepartmentAllocation).toBe(true);
      expect(availIt.departmentAvailable).toBe(0);
      expect(availIt.isAvailable).toBe(false);

      // Occupants urut berdasarkan actualEndDate ASC (Andi 2026-12-31 duluan, baru Rina 2027-03-05)
      expect(availIt.occupants?.length).toBe(2);
      expect(availIt.occupants?.[0].internName).toBe('Andi Peserta Aktif');
      expect(availIt.occupants?.[0].actualEndDate).toBe('2026-12-31');
      expect(availIt.occupants?.[0].overlapsRequestedPeriod).toBe(true);
      expect(availIt.occupants?.[1].internName).toBe('Rina Peserta Terjadwal');
      expect(availIt.occupants?.[1].actualEndDate).toBe('2027-03-05');

      // Saran tanggal masuk aman Dept TI harus melewati Andi & Rina, jatuh Senin 2027-03-08!
      expect(availIt.departmentEarliestEndDate).toBe('2026-12-31');
      expect(availIt.departmentNextAvailableDate).toBe('2027-03-08');

      // 2. Buat & submit pengajuan Dina (durasi 2 bulan: 2026-12-10 -> 2027-02-10)
      const draft = await applicationService.create(internApplicant.id, {
        requestedStartDate: '2026-12-10',
        requestedEndDate: '2027-02-10',
        officeLocationId: office.id,
        cvFileId: cvFile.id,
        facultyLetterFileId: letterFile.id,
      });
      if (!draft) throw new Error('Draft gagal dibuat');
      createdAppId = draft.id;
      await applicationService.submit(draft.id, internApplicant.id);

      // 3. Approve di tanggal saran aman (2027-03-08), bahkan jika payload coba mengubah durasi
      // menjadi 6 bulan (2027-09-08), backend WAJIB mengunci ke 2 bulan -> 2027-05-08!
      const approved = await applicationService.approve(draft.id, hrAdmin.id, {
        departmentId: deptIt.id,
        officeLocationId: office.id,
        supervisorId: supervisor.id,
        actualStartDate: '2027-03-08',
        actualEndDate: '2027-09-08', // percobaan ubah durasi -> harus diabaikan backend
      });
      approvedInternshipId = approved.internship.id;

      if (!approved.internship.actualStartDate || !approved.internship.actualEndDate) {
        throw new Error('Tanggal aktual internship tidak tersimpan');
      }
      expect(formatIsoDateUtc(approved.internship.actualStartDate)).toBe('2027-03-08');
      expect(formatIsoDateUtc(approved.internship.actualEndDate)).toBe('2027-05-08');
    } finally {
      emailSpy.mockRestore();
      if (approvedInternshipId) {
        await prisma.internshipStatusHistory.deleteMany({
          where: { internshipId: approvedInternshipId },
        });
        await prisma.onboardingHistory.deleteMany({
          where: { internshipId: approvedInternshipId },
        });
        await prisma.supervisorAssignment.deleteMany({
          where: { internshipId: approvedInternshipId },
        });
        await prisma.internship.deleteMany({ where: { id: approvedInternshipId } });
      }
      await prisma.internship.deleteMany({
        where: { id: { in: existingInternships.map((i) => i.id) } },
      });
      if (createdAppId) {
        await prisma.applicationDocument.deleteMany({ where: { applicationId: createdAppId } });
        await prisma.internshipApplication.deleteMany({ where: { id: createdAppId } });
      }
      await prisma.quotaDepartmentAllocation.deleteMany({ where: { quotaId: quota.id } });
      await prisma.internshipQuota.deleteMany({ where: { id: quota.id } });
      await prisma.internProfileSkill.deleteMany({ where: { internProfileId: profileApplicant.id } });
      await prisma.internProfile.deleteMany({
        where: { id: { in: [profile1.id, profile2.id, profileApplicant.id] } },
      });
      await prisma.file.deleteMany({ where: { id: { in: [cvFile.id, letterFile.id] } } });
      await prisma.officeLocation.deleteMany({ where: { id: office.id } });
      await prisma.department.deleteMany({ where: { id: { in: [deptIt.id, deptHr.id] } } });
      await prisma.skill.deleteMany({ where: { id: skill.id } });
      await prisma.institutionMajor.deleteMany({ where: { id: major.id } });
      await prisma.institution.deleteMany({ where: { id: institution.id } });
      await prisma.userRole.deleteMany({ where: { userId: supervisor.id } });
      await prisma.user.deleteMany({
        where: {
          id: {
            in: [
              hrAdmin.id,
              supervisor.id,
              internExisting1.id,
              internExisting2.id,
              internApplicant.id,
            ],
          },
        },
      });
    }
  });
});
