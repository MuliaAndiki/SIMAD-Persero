import { describe, expect, it, spyOn } from 'bun:test';
import prisma from '../../prisma/client';
import applicationService from '../services/application.service';
import { type MailOptions, emailService } from '../services/email.service';
import internshipService from '../services/internship.service';

describe('Application Lifecycle Email Notifications (Submit & Approve/Reschedule)', () => {
  it('sends thank-you email on submit, rich start-date + department email on approve & reschedule, and stays resilient when email provider fails', async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const sentEmails: MailOptions[] = [];

    const emailSpy = spyOn(emailService, 'sendEmail').mockImplementation(async (opts) => {
      sentEmails.push(opts);
    });

    const hrAdmin = await prisma.user.create({
      data: {
        fullName: 'HR Email Tester',
        email: `hr-email-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
      },
    });

    const supervisorRole = await prisma.role.findFirst({ where: { code: 'supervisor' } });
    if (!supervisorRole) {
      throw new Error('Role supervisor tidak ditemukan untuk test');
    }

    const supervisor = await prisma.user.create({
      data: {
        fullName: 'Budi Mentor',
        email: `mentor-email-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
        userRoles: {
          create: { roleId: supervisorRole.id, assignedById: hrAdmin.id },
        },
      },
    });

    const internUser = await prisma.user.create({
      data: {
        fullName: 'Siti Calon Magang',
        email: `intern-email-${suffix}@simad.test`,
        password: 'hashed-password-placeholder',
        isActive: true,
        emailVerified: true,
      },
    });

    const institution = await prisma.institution.create({
      data: { name: `Univ Email Test ${suffix}`, shortName: `UET-${suffix.slice(-5)}` },
    });
    const major = await prisma.institutionMajor.create({
      data: { name: `Informatika Email ${suffix}`, institutionId: institution.id },
    });
    const skill = await prisma.skill.create({
      data: { name: `Skill Email ${suffix}`, category: 'Technical' },
    });
    const department = await prisma.department.create({
      data: {
        code: `DEPT-${suffix.slice(-6)}`,
        name: 'Divisi Teknologi Informasi',
        isActive: true,
      },
    });
    const office = await prisma.officeLocation.create({
      data: {
        name: `PLN UID Aceh ${suffix.slice(-4)}`,
        address: 'Jl. Tgk. H. M. Daud Beureueh No. 172, Banda Aceh',
      },
    });
    const attendanceSetting = await prisma.attendanceSetting.create({
      data: {
        officeLocationId: office.id,
        lateAfter: new Date('1970-01-01T07:45:00.000Z'),
      },
    });
    const internProfile = await prisma.internProfile.create({
      data: {
        userId: internUser.id,
        institutionId: institution.id,
        majorId: major.id,
        studentNumber: `NIM-${suffix.slice(-6)}`,
        phone: '081234567890',
        profileSkills: {
          create: { skillId: skill.id },
        },
      },
    });

    const cvFile = await prisma.file.create({
      data: {
        originalName: 'cv-siti.pdf',
        fileName: `cv-siti-${suffix}.pdf`,
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: BigInt(1024),
        storageProvider: 'r2',
        url: `cv/cv-${suffix}.pdf`,
        uploadedById: internUser.id,
      },
    });
    const letterFile = await prisma.file.create({
      data: {
        originalName: 'surat-fakultas.pdf',
        fileName: `surat-${suffix}.pdf`,
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: BigInt(2048),
        storageProvider: 'r2',
        url: `surat-pengantar/surat-${suffix}.pdf`,
        uploadedById: internUser.id,
      },
    });

    let createdAppId: string | null = null;
    let createdInternshipId: string | null = null;

    try {
      // 1. Create Draft Application
      const draft = await applicationService.create(internUser.id, {
        requestedStartDate: '2026-12-10',
        requestedEndDate: '2027-02-10',
        officeLocationId: office.id,
        cvFileId: cvFile.id,
        facultyLetterFileId: letterFile.id,
        motivation: 'Ingin belajar infrastruktur kelistrikan & TI',
      });
      if (!draft) {
        throw new Error('Draft application gagal dibuat');
      }
      createdAppId = draft.id;
      expect(sentEmails.length).toBe(0);

      // 2. Submit Application -> wajib kirim 1 email terima kasih ke intern
      const submitted = await applicationService.submit(draft.id, internUser.id);
      expect(submitted.status).toBe('SUBMITTED');
      const submitMailsToIntern = sentEmails.filter((m) => m.to === internUser.email);
      expect(submitMailsToIntern.length).toBe(1);

      const submitMail = submitMailsToIntern[0];
      expect(submitMail.to).toBe(internUser.email);
      expect(submitMail.subject).toContain('Terima Kasih');
      expect(submitMail.subject).toContain(draft.applicationNumber ?? '');
      expect(submitMail.html).toContain('Menunggu Verifikasi HR');
      expect(submitMail.html).toContain(office.name ?? '');
      expect(submitMail.html).toContain('10 Desember 2026');
      expect(submitMail.text).toContain('Terima kasih');

      // Double-submit harus ditolak 400 tanpa mengirim email ganda
      await expect(applicationService.submit(draft.id, internUser.id)).rejects.toThrow(
        'Only DRAFT or RESUBMITTED applications can be submitted',
      );
      expect(sentEmails.filter((m) => m.to === internUser.email).length).toBe(1);

      // 3. Approve Application oleh HR dengan penetapan tanggal masuk berbeda & departemen
      const approved = await applicationService.approve(draft.id, hrAdmin.id, {
        departmentId: department.id,
        officeLocationId: office.id,
        supervisorId: supervisor.id,
        actualStartDate: '2026-12-15',
        actualEndDate: '2027-02-15',
        notes: 'Harap membawa laptop pribadi dan kartu mahasiswa.',
      });
      createdInternshipId = approved.internship.id;

      // Harus mengirim email persetujuan ke intern dan email penunjukan ke mentor
      const internApprovalMails = sentEmails.filter(
        (m) => m.to === internUser.email && m.subject.includes('Disetujui'),
      );
      const mentorMails = sentEmails.filter((m) => m.to === supervisor.email);
      expect(internApprovalMails.length).toBe(1);
      expect(mentorMails.length).toBe(1);

      const internApprovalMail = internApprovalMails[0];
      const mentorMail = mentorMails[0];
      if (!internApprovalMail || !mentorMail) {
        throw new Error('Email persetujuan intern atau penunjukan mentor tidak terkirim');
      }

      // Validasi lengkap konten email persetujuan ke peserta
      expect(internApprovalMail.subject).toContain('Disetujui');
      expect(internApprovalMail.subject).toContain('15 Desember 2026');
      expect(internApprovalMail.subject).toContain('Divisi Teknologi Informasi');
      expect(internApprovalMail.html).toContain('Selasa, 15 Desember 2026');
      expect(internApprovalMail.html).toContain('15 Desember 2026 s.d. 15 Februari 2027');
      expect(internApprovalMail.html).toContain('Divisi Teknologi Informasi');
      expect(internApprovalMail.html).toContain(department.code);
      expect(internApprovalMail.html).toContain(office.name ?? '');
      expect(internApprovalMail.html).toContain('Jl. Tgk. H. M. Daud Beureueh');
      expect(internApprovalMail.html).toContain('Budi Mentor');
      expect(internApprovalMail.html).toContain('07:45 WIB');
      expect(internApprovalMail.html).toContain('membawa laptop pribadi');
      expect(internApprovalMail.html).toContain('disesuaikan dari 10 Desember 2026');
      expect(internApprovalMail.text).toContain('Divisi Teknologi Informasi');

      // 4. Reschedule Start Date -> email perubahan jadwal tetap menyertakan departemen & kantor
      await internshipService.rescheduleStartDate(approved.internship.id, hrAdmin.id, {
        newStartDate: '2026-12-21',
        reason: 'Penyesuaian jadwal orientasi batch baru',
      });
      const rescheduleMail = sentEmails.find(
        (m) => m.to === internUser.email && m.subject.includes('Perubahan Jadwal Masuk'),
      );
      expect(rescheduleMail).toBeDefined();
      expect(rescheduleMail?.to).toBe(internUser.email);
      expect(rescheduleMail?.subject).toContain('Perubahan Jadwal Masuk');
      expect(rescheduleMail?.html).toContain('Senin, 21 Desember 2026');
      expect(rescheduleMail?.html).toContain('Divisi Teknologi Informasi');
      expect(rescheduleMail?.html).toContain(office.name ?? '');

      // 5. Ketahanan Best-Effort: kegagalan Resend tidak boleh menggagalkan submit
      emailSpy.mockRejectedValueOnce(new Error('Resend API down'));
      await prisma.internshipApplication.update({
        where: { id: draft.id },
        data: { status: 'RESUBMITTED' },
      });
      const resubmitted = await applicationService.submit(draft.id, internUser.id);
      expect(resubmitted.status).toBe('SUBMITTED');
    } finally {
      emailSpy.mockRestore();
      if (createdInternshipId) {
        await prisma.internshipStatusHistory.deleteMany({
          where: { internshipId: createdInternshipId },
        });
        await prisma.onboardingHistory.deleteMany({
          where: { internshipId: createdInternshipId },
        });
        await prisma.supervisorAssignment.deleteMany({
          where: { internshipId: createdInternshipId },
        });
        await prisma.internship.deleteMany({ where: { id: createdInternshipId } });
      }
      if (createdAppId) {
        await prisma.applicationDocument.deleteMany({ where: { applicationId: createdAppId } });
        await prisma.internshipApplication.deleteMany({ where: { id: createdAppId } });
      }
      await prisma.attendanceSetting.deleteMany({ where: { id: attendanceSetting.id } });
      await prisma.internProfileSkill.deleteMany({ where: { internProfileId: internProfile.id } });
      await prisma.internProfile.deleteMany({ where: { id: internProfile.id } });
      await prisma.file.deleteMany({ where: { id: { in: [cvFile.id, letterFile.id] } } });
      await prisma.officeLocation.deleteMany({ where: { id: office.id } });
      await prisma.department.deleteMany({ where: { id: department.id } });
      await prisma.skill.deleteMany({ where: { id: skill.id } });
      await prisma.institutionMajor.deleteMany({ where: { id: major.id } });
      await prisma.institution.deleteMany({ where: { id: institution.id } });
      await prisma.userRole.deleteMany({ where: { userId: supervisor.id } });
      await prisma.user.deleteMany({
        where: { id: { in: [internUser.id, supervisor.id, hrAdmin.id] } },
      });
    }
  });
});
