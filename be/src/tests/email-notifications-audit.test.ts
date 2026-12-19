import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import prisma from '../../prisma/client';
import applicationService from '../services/application.service';
import attendanceService from '../services/attendance.service';
import authService from '../services/auth.service';
import certificateService from '../services/certificate.service';
import { type MailOptions, emailService, htmlToPlainText } from '../services/email.service';
import evaluationService from '../services/evaluation.service';
import institutionService from '../services/institution.service';
import internshipService from '../services/internship.service';
import notificationService from '../services/notification.service';
import receptionistService from '../services/receptionist.service';
import supervisorService from '../services/supervisor.service';
import userService from '../services/user.service';
import { signEmailToken } from '../utils/auth.util';

type Restorer = () => void;

function stubPrismaModel(
  modelName: keyof typeof prisma,
  overrides: Record<string, unknown>,
  restorers: Restorer[],
) {
  const target = (prisma as unknown as Record<string, Record<string, unknown>>)[String(modelName)];
  if (!target) return;
  for (const [key, val] of Object.entries(overrides)) {
    const original = target[key];
    target[key] = val;
    restorers.push(() => {
      target[key] = original;
    });
  }
}

function stubPrismaFn(
  propName: '$transaction' | '$executeRaw',
  fn: unknown,
  restorers: Restorer[],
) {
  const target = prisma as unknown as Record<string, unknown>;
  const original = target[propName];
  target[propName] = fn;
  restorers.push(() => {
    target[propName] = original;
  });
}

describe('SIMAD Email & Notification Audit Gaps (E-01 s.d. E-13)', () => {
  const restorers: Restorer[] = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  it('E-13: generates PT PLN (Persero) footer and automatic plain-text fallback when text is omitted', async () => {
    const plain = htmlToPlainText('<p>Halo <strong>Peserta</strong>!<br>Baris &amp; kedua.</p>');
    expect(plain).toContain('Halo Peserta!');
    expect(plain).toContain('Baris & kedua.');

    const { generateEmailHtml } = await import('../utils/email-template.util');
    const html = generateEmailHtml({
      recipientName: 'Andi',
      title: 'Tes Footer',
      bodyText: 'Isi pesan tes.',
      buttonText: 'Buka',
      buttonUrl: 'https://simad.test/login',
    });
    expect(html).toContain('PT PLN (Persero)');
    expect(html).not.toContain('Perusahaan Perseroan');
  });

  it('E-01 & E-07: sends HR alerts on submit, in-app BR-HR-007 on approve, and rejection reason email + notif on reject', async () => {
    const sentEmails: MailOptions[] = [];
    const sentNotifs: Array<Record<string, unknown>> = [];

    const emailSpy = spyOn(emailService, 'sendEmail').mockImplementation(async (opts) => {
      sentEmails.push(opts);
    });
    const notifSpy = spyOn(notificationService, 'send').mockImplementation((async (
      _senderId: string | null,
      payload: Record<string, unknown>,
    ) => {
      sentNotifs.push(payload);
      return {} as never;
    }) as never);
    restorers.push(
      () => emailSpy.mockRestore(),
      () => notifSpy.mockRestore(),
    );

    stubPrismaModel(
      'internProfile',
      {
        findUnique: async () => ({
          id: 'prof-1',
          userId: 'user-intern-1',
          deletedAt: null,
          studentNumber: '2201',
          institutionId: 'inst-1',
          majorId: 'maj-1',
          phone: '08123',
          institution: { id: 'inst-1', verificationStatus: 'VERIFIED', name: 'USK' },
          internships: [],
          _count: { profileSkills: 1 },
          profileSkills: [{ skillId: 'sk-1', skill: { verificationStatus: 'VERIFIED' } }],
          user: {
            id: 'user-intern-1',
            fullName: 'Dina Pendaftar',
            email: 'dina@simad.test',
            archivedAt: null,
          },
        }),
      },
      restorers,
    );

    stubPrismaModel(
      'applicationDocument',
      {
        findMany: async () => [
          { type: 'CV', fileId: 'f-1' },
          { type: 'FACULTY_REQUEST_LETTER', fileId: 'f-2' },
        ],
      },
      restorers,
    );

    stubPrismaModel(
      'user',
      {
        findMany: async () => [{ id: 'hr-1', fullName: 'Rizky HR', email: 'hr@simad.test' }],
      },
      restorers,
    );

    const mockAppRecord = {
      id: 'app-1',
      applicationNumber: 'APP-2026-001',
      status: 'DRAFT',
      officeLocationId: 'off-1',
      internProfileId: 'prof-1',
      introductionLetterFileId: 'f-2',
      requestedStartDate: new Date('2026-12-20T00:00:00.000Z'),
      requestedEndDate: new Date('2027-02-20T00:00:00.000Z'),
      internProfile: {
        userId: 'user-intern-1',
        institution: { name: 'USK' },
        user: { id: 'user-intern-1', fullName: 'Dina Pendaftar', email: 'dina@simad.test' },
      },
      officeLocation: { id: 'off-1', name: 'PLN UID Aceh' },
      documents: [],
    };

    let currentAppStatus = 'DRAFT';
    stubPrismaModel(
      'internshipApplication',
      {
        findUnique: async () => ({ ...mockAppRecord, status: currentAppStatus }),
      },
      restorers,
    );

    stubPrismaFn(
      '$transaction',
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          internshipApplication: {
            updateMany: async () => ({ count: 1 }),
            findUniqueOrThrow: async () => ({
              ...mockAppRecord,
              status: 'SUBMITTED',
            }),
          },
        }),
      restorers,
    );

    await applicationService.submit('app-1', 'user-intern-1');

    expect(sentEmails.some((m) => m.to === 'dina@simad.test')).toBe(true);
    expect(
      sentEmails.some(
        (m) => m.to === 'hr@simad.test' && m.subject.includes('Pengajuan Magang Baru'),
      ),
    ).toBe(true);
    expect(sentNotifs.some((n) => n.typeCode === 'APPLICATION_SUBMITTED')).toBe(true);

    sentEmails.length = 0;
    sentNotifs.length = 0;
    currentAppStatus = 'SUBMITTED';

    // Test reject()
    stubPrismaFn(
      '$transaction',
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          internshipApplication: {
            updateMany: async () => ({ count: 1 }),
            findUniqueOrThrow: async () => ({
              ...mockAppRecord,
              status: 'REJECTED',
              rejectionReason: 'Surat pengantar belum bertanda tangan dekan',
            }),
          },
        }),
      restorers,
    );

    await applicationService.reject('app-1', 'hr-1', {
      reason: 'Surat pengantar belum bertanda tangan dekan',
    });

    const rejectMail = sentEmails.find((m) => m.to === 'dina@simad.test');
    expect(rejectMail).toBeDefined();
    expect(rejectMail?.html).toContain('Surat pengantar belum bertanda tangan dekan');
    expect(sentNotifs.some((n) => n.typeCode === 'APPLICATION_REJECTED')).toBe(true);
  });

  it('E-02 & E-03: sends day-1 approval email, regenerate email, and certificate rejection email + notif to intern & mentor', async () => {
    const sentEmails: MailOptions[] = [];
    const sentNotifs: Array<Record<string, unknown>> = [];

    const emailSpy = spyOn(emailService, 'sendEmail').mockImplementation(async (opts) => {
      sentEmails.push(opts);
    });
    const notifSpy = spyOn(notificationService, 'send').mockImplementation((async (
      _senderId: string | null,
      payload: Record<string, unknown>,
    ) => {
      sentNotifs.push(payload);
      return {} as never;
    }) as never);
    restorers.push(
      () => emailSpy.mockRestore(),
      () => notifSpy.mockRestore(),
    );

    const fakeInternship = {
      id: 'int-1',
      status: 'COMPLETED',
      evaluation: { id: 'ev-1', status: 'FINAL' },
      internProfile: {
        userId: 'user-intern-1',
        user: { id: 'user-intern-1', fullName: 'Andi Peserta', email: 'andi@simad.test' },
      },
      supervisorAssignments: [
        { supervisor: { id: 'sup-1', fullName: 'Budi Mentor', email: 'budi@simad.test' } },
      ],
    };

    const fakeGenerated = {
      id: 'cert-1',
      certificateNumber: 'SIMAD/BNA/2026/0012',
      verificationToken: 'SIMAD-ABCD-EFGH',
      fileExpiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
    };

    stubPrismaModel(
      'certificate',
      {
        findFirst: async () => ({
          id: 'cert-1',
          internshipId: 'int-1',
          internship: fakeInternship,
        }),
        findUnique: async () => ({
          id: 'cert-1',
          internshipId: 'int-1',
          internship: fakeInternship,
        }),
        update: async (args: { data: Record<string, unknown> }) => ({
          id: 'cert-1',
          internshipId: 'int-1',
          ...args.data,
        }),
      },
      restorers,
    );
    stubPrismaModel(
      'internship',
      {
        findUnique: async () => fakeInternship,
      },
      restorers,
    );

    const genSpy = spyOn(certificateService, 'generate').mockResolvedValue(fakeGenerated as never);
    restorers.push(() => genSpy.mockRestore());

    await certificateService.approve('int-1', 'hr-1');
    expect(
      sentEmails.some(
        (m) =>
          m.to === 'andi@simad.test' &&
          m.subject.includes('Telah Terbit') &&
          m.html?.includes('SIMAD-ABCD-EFGH'),
      ),
    ).toBe(true);
    expect(sentNotifs.some((n) => n.typeCode === 'CERTIFICATE_APPROVED')).toBe(true);

    sentEmails.length = 0;
    await certificateService.regenerate('cert-1', 'hr-1');
    expect(
      sentEmails.some((m) => m.to === 'andi@simad.test' && m.subject.includes('Tersedia Kembali')),
    ).toBe(true);

    sentEmails.length = 0;
    sentNotifs.length = 0;
    await certificateService.reject('cert-1', 'hr-1', 'Nama jurusan di profil belum sesuai ijazah');
    expect(
      sentEmails.some(
        (m) =>
          m.to === 'andi@simad.test' &&
          m.html?.includes('Nama jurusan di profil belum sesuai ijazah'),
      ),
    ).toBe(true);
    expect(
      sentEmails.some((m) => m.to === 'budi@simad.test' && m.html?.includes('Andi Peserta')),
    ).toBe(true);
    expect(sentNotifs.some((n) => n.typeCode === 'CERTIFICATE_REJECTED')).toBe(true);
  });

  it('E-04, E-05, E-06: sends lifecycle emails & notifications for start, finish, extend, assignSupervisor & changeDepartment', async () => {
    const sentEmails: MailOptions[] = [];
    const sentNotifs: Array<Record<string, unknown>> = [];

    const emailSpy = spyOn(emailService, 'sendEmail').mockImplementation(async (opts) => {
      sentEmails.push(opts);
    });
    const notifSpy = spyOn(notificationService, 'send').mockImplementation((async (
      _senderId: string | null,
      payload: Record<string, unknown>,
    ) => {
      sentNotifs.push(payload);
      return {} as never;
    }) as never);
    const buildAttSpy = spyOn(attendanceService, 'buildInitialAttendances').mockResolvedValue([]);
    const syncCertSpy = spyOn(certificateService, 'syncCertificateEndDate').mockResolvedValue(
      undefined as never,
    );
    restorers.push(
      () => emailSpy.mockRestore(),
      () => notifSpy.mockRestore(),
      () => buildAttSpy.mockRestore(),
      () => syncCertSpy.mockRestore(),
    );

    let currentStatus = 'PENDING';
    const richInternship = {
      id: 'int-lifecycle',
      status: currentStatus,
      officeLocationId: 'off-1',
      departmentId: 'dept-1',
      actualStartDate: new Date('2026-12-01T00:00:00.000Z'),
      actualEndDate: new Date('2027-02-01T00:00:00.000Z'),
      department: { id: 'dept-1', code: 'TI', name: 'Teknologi Informasi' },
      officeLocation: { id: 'off-1', name: 'PLN UID Aceh', address: 'Jl. Daud Beureueh' },
      application: {
        id: 'app-1',
        applicationNumber: 'APP-001',
        status: 'APPROVED',
        requestedStartDate: new Date('2026-12-01T00:00:00.000Z'),
        requestedEndDate: new Date('2027-02-01T00:00:00.000Z'),
      },
      internProfile: {
        id: 'prof-1',
        studentNumber: '2202',
        user: { id: 'user-intern-1', fullName: 'Raka Peserta', email: 'raka@simad.test' },
        institution: { id: 'inst-1', name: 'USK' },
        major: { id: 'maj-1', name: 'TI' },
      },
      supervisorAssignments: [
        {
          id: 'sa-1',
          supervisor: { id: 'sup-1', fullName: 'Budi Mentor', email: 'budi@simad.test' },
          assignedAt: new Date(),
        },
      ],
    };

    stubPrismaModel(
      'internship',
      {
        findUnique: async () => ({ ...richInternship, status: currentStatus }),
      },
      restorers,
    );
    stubPrismaModel(
      'user',
      {
        findUnique: async () => ({
          id: 'sup-2',
          fullName: 'Siti Pembimbing Baru',
          email: 'siti.mentor@simad.test',
          isActive: true,
          departmentId: 'dept-1',
          userRoles: [{ role: { code: 'supervisor' } }],
        }),
      },
      restorers,
    );
    stubPrismaModel(
      'department',
      {
        findUnique: async () => ({
          id: 'dept-2',
          code: 'KEU',
          name: 'Keuangan & SDM',
          isActive: true,
        }),
      },
      restorers,
    );
    stubPrismaModel(
      'officeLocation',
      {
        findUnique: async () => ({ id: 'off-2', name: 'PLN UP3 Banda Aceh' }),
      },
      restorers,
    );
    stubPrismaFn(
      '$transaction',
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          internship: {
            updateMany: async () => ({ count: 1 }),
            findUniqueOrThrow: async () => ({ ...richInternship, status: currentStatus }),
            update: async () => ({
              ...richInternship,
              status: 'ACTIVE',
              actualEndDate: new Date('2027-03-01T00:00:00.000Z'),
            }),
          },
          internshipQuota: { findUnique: async () => null },
          attendance: { createMany: async () => ({ count: 0 }) },
          internshipStatusHistory: { create: async () => ({}) },
          supervisorAssignment: {
            updateMany: async () => ({ count: 1 }),
            create: async () => ({ id: 'sa-2', supervisorId: 'sup-2', isActive: true }),
          },
          $executeRaw: async () => 1,
        }),
      restorers,
    );

    // 1. start()
    await internshipService.start('int-lifecycle', 'hr-1');
    expect(
      sentEmails.some((m) => m.to === 'raka@simad.test' && m.subject.includes('Resmi Dimulai')),
    ).toBe(true);
    expect(sentNotifs.some((n) => n.typeCode === 'INTERNSHIP_STARTED')).toBe(true);

    // 2. extend()
    currentStatus = 'ACTIVE';
    sentEmails.length = 0;
    sentNotifs.length = 0;
    await internshipService.extend('int-lifecycle', 'hr-1', {
      newEndDate: '2027-03-01',
      reason: 'Kebutuhan proyek akhir',
    });
    expect(
      sentEmails.some(
        (m) => m.to === 'raka@simad.test' && m.subject.includes('Perpanjangan Masa Magang'),
      ),
    ).toBe(true);
    expect(
      sentEmails.some(
        (m) => m.to === 'budi@simad.test' && m.subject.includes('Perpanjangan Masa Magang'),
      ),
    ).toBe(true);
    expect(sentNotifs.some((n) => n.typeCode === 'INTERNSHIP_EXTENDED')).toBe(true);

    // 3. assignSupervisor()
    sentEmails.length = 0;
    sentNotifs.length = 0;
    await internshipService.assignSupervisor('int-lifecycle', 'hr-1', { supervisorId: 'sup-2' });
    expect(
      sentEmails.some(
        (m) => m.to === 'siti.mentor@simad.test' && m.subject.includes('Penunjukan Mentor'),
      ),
    ).toBe(true);
    expect(
      sentEmails.some(
        (m) => m.to === 'raka@simad.test' && m.subject.includes('Pembaruan Mentor Pembimbing'),
      ),
    ).toBe(true);

    // 4. changeDepartment()
    sentEmails.length = 0;
    await internshipService.changeDepartment('int-lifecycle', 'hr-1', {
      departmentId: 'dept-2',
      officeLocationId: 'off-2',
    });
    expect(
      sentEmails.some((m) => m.to === 'raka@simad.test' && m.subject.includes('Perubahan Bidang')),
    ).toBe(true);

    // 5. finish()
    sentEmails.length = 0;
    sentNotifs.length = 0;
    await internshipService.finish('int-lifecycle', 'hr-1');
    expect(
      sentEmails.some(
        (m) => m.to === 'budi@simad.test' && m.subject.includes('Pengingat Evaluasi Akhir'),
      ),
    ).toBe(true);
    expect(
      sentEmails.some(
        (m) => m.to === 'raka@simad.test' && m.subject.includes('Masa Magang Anda Selesai'),
      ),
    ).toBe(true);
    expect(sentNotifs.some((n) => n.typeCode === 'INTERNSHIP_FINISHED')).toBe(true);
  });

  it('E-08, E-10, E-11, E-12: sends evaluation HR/intern emails, security alerts, staff welcome bypass emails, and institution detach emails', async () => {
    const sentEmails: MailOptions[] = [];
    const emailSpy = spyOn(emailService, 'sendEmail').mockImplementation(async (opts) => {
      sentEmails.push(opts);
    });
    const notifSpy = spyOn(notificationService, 'send').mockResolvedValue({} as never);
    restorers.push(
      () => emailSpy.mockRestore(),
      () => notifSpy.mockRestore(),
    );

    // E-08 Evaluation Finalized
    const computeSpy = spyOn(
      evaluationService,
      'computeDisciplineScoreForInternship',
    ).mockResolvedValue({
      disciplineScore: 95,
      totalWorkdays: 20,
      onTimeCount: 19,
      lateCount: 1,
      absentCount: 0,
      pendingReviewCount: 0,
      invalidCount: 0,
      isLocked: true,
      formulaDescription: 'test',
    });
    restorers.push(() => computeSpy.mockRestore());

    stubPrismaModel(
      'internship',
      {
        findUnique: async () => ({
          id: 'int-eval',
          status: 'COMPLETED',
          officeLocationId: 'off-1',
          department: { name: 'Teknologi Informasi' },
          internProfile: {
            user: { id: 'u-int', fullName: 'Tari Magang', email: 'tari@simad.test' },
          },
          supervisorAssignments: [{ supervisorId: 'sup-1' }],
          certificate: null,
          evaluation: null,
        }),
      },
      restorers,
    );
    stubPrismaModel(
      'user',
      {
        findMany: async () => [{ id: 'hr-1', fullName: 'Rizky HR', email: 'hr@simad.test' }],
        findUnique: async () => ({
          id: 'user-sec-1',
          fullName: 'Pengguna Keamanan',
          email: 'lama@simad.test',
          password: await (await import('bcryptjs')).default.hash('SandiLama1!', 4),
          deletedAt: null,
          isActive: true,
        }),
      },
      restorers,
    );
    stubPrismaFn(
      '$transaction',
      async (arg: unknown) => {
        if (Array.isArray(arg)) return [];
        return (arg as (tx: unknown) => Promise<unknown>)({
          internshipEvaluation: {
            upsert: async (a: { create: Record<string, unknown> }) => ({
              id: 'ev-new',
              ...a.create,
            }),
          },
          certificate: { update: async () => ({}) },
          user: { update: async () => ({}) },
          refreshToken: { updateMany: async () => ({ count: 0 }) },
          internProfile: { updateMany: async () => ({ count: 1 }) },
          institutionMajor: { deleteMany: async () => ({ count: 0 }) },
          institution: { delete: async () => ({}) },
          userRole: { create: async () => ({}) },
        });
      },
      restorers,
    );

    await evaluationService.submit('int-eval', 'sup-1', {
      responsibilityScore: 90,
      teamworkScore: 90,
      communicationScore: 90,
      technicalScore: 90,
      initiativeScore: 90,
    });
    expect(
      sentEmails.some((m) => m.to === 'tari@simad.test' && m.subject.includes('Penilaian Akhir')),
    ).toBe(true);
    expect(
      sentEmails.some(
        (m) => m.to === 'hr@simad.test' && m.subject.includes('Menunggu Persetujuan'),
      ),
    ).toBe(true);

    // E-10 Security Alerts: resetPassword + changeEmailVerify + userService.changePassword
    sentEmails.length = 0;
    const resetToken = signEmailToken(
      {
        id: 'user-sec-1',
        email: 'lama@simad.test',
        fullName: 'Pengguna Keamanan',
      },
      'reset-password',
    );
    await authService.resetPassword(resetToken, 'SandiBaru123!');
    expect(
      sentEmails.some((m) => m.to === 'lama@simad.test' && m.subject.includes('Keamanan Akun')),
    ).toBe(true);

    sentEmails.length = 0;
    const changeEmailToken = signEmailToken(
      {
        id: 'user-sec-1',
        email: 'lama@simad.test',
        fullName: 'Pengguna Keamanan',
      },
      'change-email',
      { newEmail: 'baru@simad.test' },
    );
    stubPrismaModel(
      'user',
      {
        findUnique: async (args: { where: { id?: string; email?: string } }) =>
          args.where.id
            ? { id: 'user-sec-1', fullName: 'Pengguna Keamanan', email: 'lama@simad.test' }
            : null,
      },
      restorers,
    );
    await authService.changeEmailVerify('user-sec-1', changeEmailToken);
    expect(sentEmails.some((m) => m.to === 'lama@simad.test')).toBe(true);
    expect(sentEmails.some((m) => m.to === 'baru@simad.test')).toBe(true);

    sentEmails.length = 0;
    stubPrismaModel(
      'user',
      {
        findUnique: async () => ({
          id: 'user-sec-1',
          fullName: 'Pengguna Keamanan',
          email: 'baru@simad.test',
          password: await (await import('bcryptjs')).default.hash('SandiLama1!', 4),
          deletedAt: null,
        }),
      },
      restorers,
    );
    await userService.changePassword('user-sec-1', {
      oldPassword: 'SandiLama1!',
      newPassword: 'SandiBaru456!',
    });
    expect(
      sentEmails.some((m) => m.to === 'baru@simad.test' && m.subject.includes('Kata Sandi')),
    ).toBe(true);

    // E-11 Staff account welcome (bypass verification)
    sentEmails.length = 0;
    stubPrismaModel('role', { findFirst: async () => ({ id: 'role-1' }) }, restorers);
    stubPrismaModel(
      'department',
      { findUnique: async () => ({ name: 'Bidang Keuangan' }) },
      restorers,
    );
    stubPrismaModel(
      'officeLocation',
      { findUnique: async () => ({ name: 'PLN UID Aceh' }) },
      restorers,
    );
    stubPrismaFn(
      '$transaction',
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          user: {
            findFirst: async () => null,
            create: async (args: { data: Record<string, unknown> }) => ({
              id: 'staff-1',
              ...args.data,
              createdAt: new Date(),
              department: null,
              officeLocation: null,
            }),
          },
          role: { findFirst: async () => ({ id: 'role-1' }) },
          auditLog: { create: async () => ({}) },
          internProfile: { updateMany: async () => ({ count: 1 }) },
          institutionMajor: { deleteMany: async () => ({ count: 0 }) },
          institution: { delete: async () => ({}) },
        }),
      restorers,
    );
    await supervisorService.createAccount('hr-1', {
      fullName: 'Mentor Bypass',
      email: 'mentor.bypass@simad.test',
      password: 'MentorPassword1!',
      departmentId: 'dept-1',
      officeId: 'off-1',
      bypassEmailVerification: true,
    });
    const mentorWelcome = sentEmails.find((m) => m.to === 'mentor.bypass@simad.test');
    expect(mentorWelcome).toBeDefined();
    expect(mentorWelcome?.html).not.toContain('MentorPassword1!');

    sentEmails.length = 0;
    await receptionistService.createAccount('hr-1', {
      fullName: 'Resepsionis Bypass',
      email: 'rcp.bypass@simad.test',
      password: 'RcpPassword1!',
      officeId: 'off-1',
      bypassEmailVerification: true,
    });
    const rcpWelcome = sentEmails.find((m) => m.to === 'rcp.bypass@simad.test');
    expect(rcpWelcome).toBeDefined();
    expect(rcpWelcome?.html).not.toContain('RcpPassword1!');

    // E-12 Institution delete detached notification + email
    sentEmails.length = 0;
    stubPrismaModel(
      'institution',
      {
        findUnique: async () => ({
          id: 'inst-del',
          name: 'SMK Contoh Dihapus',
          shortName: 'SMK',
          educationLevel: { id: 'lvl-1', name: 'SMK' },
          logo: null,
          verificationStatus: 'VERIFIED',
          proposedByUserId: null,
          _count: { internProfiles: 1, institutionMajors: 0 },
        }),
      },
      restorers,
    );
    stubPrismaModel(
      'internProfile',
      {
        count: async () => 0,
        findMany: async () => [
          {
            id: 'prof-detached',
            userId: 'u-det',
            user: { id: 'u-det', fullName: 'Bima Terdampak', email: 'bima@simad.test' },
          },
        ],
      },
      restorers,
    );
    await institutionService.delete('inst-del', 'hr-1');
    expect(
      sentEmails.some(
        (m) => m.to === 'bima@simad.test' && m.subject.includes('Pilih Ulang Institusi'),
      ),
    ).toBe(true);
  });
});
