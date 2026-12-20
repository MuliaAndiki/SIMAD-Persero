import { afterEach, describe, expect, it } from 'bun:test';
import prisma from '../../prisma/client';
import app from '../app';
import receptionistService from '../services/receptionist.service';
import supervisorService from '../services/supervisor.service';
import { signAccessToken } from '../utils/auth.util';

describe('Staff Detail Endpoints (Supervisor & Receptionist)', () => {
  const originals = {
    user: prisma.user,
    supervisorAssignment: prisma.supervisorAssignment,
    internshipEvaluation: prisma.internshipEvaluation,
    attendanceSetting: prisma.attendanceSetting,
    department: prisma.department,
    internship: prisma.internship,
    internshipApplication: prisma.internshipApplication,
    auditLog: prisma.auditLog,
  };

  afterEach(() => {
    const p = prisma as unknown as Record<string, unknown>;
    p.user = originals.user;
    p.supervisorAssignment = originals.supervisorAssignment;
    p.internshipEvaluation = originals.internshipEvaluation;
    p.attendanceSetting = originals.attendanceSetting;
    p.department = originals.department;
    p.internship = originals.internship;
    p.internshipApplication = originals.internshipApplication;
    p.auditLog = originals.auditLog;
  });

  it('enriches supervisorService.getById with placement, account timestamps, active+past assignments, and evaluations', async () => {
    const p = prisma as unknown as Record<string, unknown>;
    p.user = {
      findUnique: async () => ({
        id: 'sup-1',
        fullName: 'Hendra Wijaya',
        email: 'hendra@pln.co.id',
        isActive: true,
        emailVerified: true,
        emailVerifiedAt: new Date('2026-08-01T02:00:00.000Z'),
        lastLoginAt: new Date('2026-12-19T01:30:00.000Z'),
        lastActiveAt: new Date('2026-12-19T04:00:00.000Z'),
        avatarFileId: null,
        createdAt: new Date('2026-07-01T00:00:00.000Z'),
        deletedAt: null,
        departmentId: 'dept-1',
        officeId: 'off-1',
        department: { id: 'dept-1', name: 'Teknologi Informasi', code: 'TI' },
        officeLocation: {
          id: 'off-1',
          name: 'PLN UID Aceh',
          address: 'Jl. Tgk. H. Daud Beureueh No. 172',
          radiusMeter: 150,
        },
        userRoles: [{ role: { code: 'supervisor' } }],
      }),
    };

    p.supervisorAssignment = {
      count: async ({ where }: { where?: { isActive?: boolean; internship?: unknown } }) => {
        if (where?.isActive === true) return 1;
        if (where?.internship) return 1;
        return 2;
      },
      findMany: async ({ where }: { where?: { isActive?: boolean } }) => {
        const isActive = where?.isActive ?? true;
        return [
          {
            id: isActive ? 'asg-active' : 'asg-past',
            internshipId: isActive ? 'int-1' : 'int-0',
            supervisorId: 'sup-1',
            assignedById: 'hr-1',
            assignedAt: new Date('2026-09-01T00:00:00.000Z'),
            endedAt: isActive ? null : new Date('2026-11-30T00:00:00.000Z'),
            isActive,
            internship: {
              id: isActive ? 'int-1' : 'int-0',
              status: isActive ? 'ACTIVE' : 'CERTIFICATE_GENERATED',
              actualStartDate: new Date('2026-09-01T00:00:00.000Z'),
              actualEndDate: new Date('2026-12-30T00:00:00.000Z'),
              internProfile: {
                studentNumber: isActive ? '210810701001' : '210810701002',
                user: {
                  id: isActive ? 'u-1' : 'u-2',
                  fullName: isActive ? 'Mulia Andiki' : 'Maya Kartika',
                  email: isActive ? 'mulia@simad.local' : 'maya@simad.local',
                },
              },
              department: { id: 'dept-1', name: 'Teknologi Informasi' },
              officeLocation: { id: 'off-1', name: 'PLN UID Aceh' },
              evaluation: isActive
                ? null
                : {
                    id: 'eval-1',
                    status: 'FINAL',
                    finalScore: 89.5,
                    grade: 'A',
                    submittedAt: new Date('2026-12-01T00:00:00.000Z'),
                  },
            },
          },
        ];
      },
    };

    p.internshipEvaluation = {
      count: async ({ where }: { where?: { status?: string } }) => (where?.status === 'FINAL' ? 1 : 2),
    };

    const detail = await supervisorService.getById('sup-1');

    expect(detail.fullName).toBe('Hendra Wijaya');
    expect(detail.officeLocation?.address).toContain('Daud Beureueh');
    expect(detail.emailVerifiedAt).toBeInstanceOf(Date);
    expect(detail.lastLoginAt).toBeInstanceOf(Date);
    expect(detail.assignments).toHaveLength(1);
    expect(detail.pastAssignments).toHaveLength(1);
    expect(detail.pastAssignments[0].internship?.evaluation?.finalScore).toBe(89.5);
    expect(detail.summary).toEqual({
      totalAssignmentsCount: 2,
      activeAssignmentsCount: 1,
      completedInternshipsCount: 1,
      evaluationsTotalCount: 2,
      evaluationsFinalCount: 1,
    });
  });

  it('enriches receptionistService.getById and serves HTTP route /api/v1/receptionists/:id cleanly', async () => {
    const p = prisma as unknown as Record<string, unknown>;
    p.user = {
      findUnique: async ({ where }: { where?: { id?: string } }) => {
        if (where?.id === 'hr-1') {
          return {
            id: 'hr-1',
            fullName: 'HR Admin',
            email: 'hr@pln.co.id',
            isActive: true,
            deletedAt: null,
            archivedAt: null,
            tokenVersion: 0,
            userRoles: [{ role: { code: 'hr_admin' } }],
          };
        }
        return {
          id: 'rec-1',
          fullName: 'Siti Aminah',
          email: 'siti.resepsionis@pln.co.id',
          isActive: true,
          emailVerified: true,
          emailVerifiedAt: new Date('2026-08-10T03:00:00.000Z'),
          lastLoginAt: new Date('2026-12-20T01:00:00.000Z'),
          lastActiveAt: new Date('2026-12-20T02:00:00.000Z'),
          avatarFileId: null,
          createdAt: new Date('2026-08-10T02:00:00.000Z'),
          deletedAt: null,
          departmentId: null,
          officeId: 'off-1',
          department: null,
          officeLocation: {
            id: 'off-1',
            name: 'PLN UID Aceh',
            address: 'Jl. Tgk. H. Daud Beureueh No. 172',
            radiusMeter: 150,
          },
          userRoles: [{ role: { code: 'receptionist' } }],
        };
      },
    };

    p.attendanceSetting = {
      findFirst: async () => ({
        checkInStart: new Date('1970-01-01T06:30:00.000Z'),
        checkInEnd: new Date('1970-01-01T09:30:00.000Z'),
        lateAfter: new Date('1970-01-01T08:00:00.000Z'),
        checkOutStart: new Date('1970-01-01T16:30:00.000Z'),
        checkOutEnd: new Date('1970-01-01T19:00:00.000Z'),
        allowWeekend: false,
      }),
    };

    p.department = {
      findMany: async () => [
        { id: 'dept-1', name: 'Teknologi Informasi', code: 'TI' },
        { id: 'dept-2', name: 'Perencanaan', code: 'REN' },
      ],
    };

    p.internship = {
      count: async ({ where }: { where?: { status?: string } }) => (where?.status === 'ACTIVE' ? 8 : 20),
    };

    p.internshipApplication = {
      count: async ({ where }: { where?: { status?: unknown } }) =>
        where?.status === 'APPROVED' ? 12 : 3,
    };

    p.auditLog = {
      count: async () => 14,
    };

    const detail = await receptionistService.getById('rec-1');
    expect(detail.officeLocation?.name).toBe('PLN UID Aceh');
    expect(detail.officeAttendanceSetting?.checkInStart).toBe('06:30');
    expect(detail.officeAttendanceSetting?.checkOutEnd).toBe('19:00');
    expect(detail.officeAttendanceSetting?.usingDefaultSchedule).toBe(false);
    expect(detail.officeDepartments).toHaveLength(2);
    expect(detail.officeOverview).toEqual({
      activeInternsCount: 8,
      pendingApplicationsCount: 3,
      approvedApplicationsCount: 12,
      totalInternsCount: 20,
      departmentsCount: 2,
      recordedActionsCount: 14,
    });

    const token = await signAccessToken({
      id: 'hr-1',
      email: 'hr@pln.co.id',
      fullName: 'HR Admin',
    });
    const res = await app.handle(
      new Request('http://localhost/api/v1/receptionists/00000000-0000-4000-8000-000000000001', {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-internal-api-key': process.env.INTERNAL_API_SECRET || '',
        },
      }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data?: { officeOverview?: { departmentsCount: number } } };
    expect(json.data?.officeOverview?.departmentsCount).toBe(2);
  });
});
