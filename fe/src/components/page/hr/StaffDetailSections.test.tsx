import { describe, expect, it } from 'bun:test';
import { ReceptionistTable } from '@/components/organisms/receptionist/ReceptionistTable';
import { SupervisorTable } from '@/components/organisms/supervisor/SupervisorTable';
import { ReceptionistDetailSection } from '@/components/page/hr/ReceptionistDetailSection';
import { SupervisorDetailSection } from '@/components/page/hr/SupervisorDetailSection';
import { renderToStaticMarkup } from 'react-dom/server';

const dummyAlert = {
  confirm: async () => false,
} as never;

describe('HR Mentor & Receptionist Dynamic [id] Detail Pages & Navigation Links', () => {
  it('links SupervisorTable rows directly to /hr_admin/supervisors/[id]', () => {
    const html = renderToStaticMarkup(
      <SupervisorTable
        supervisors={[
          {
            id: 'sup-123',
            fullName: 'Hendra Wijaya',
            email: 'hendra@pln.co.id',
            isActive: true,
            avatarFileId: null,
            createdAt: '2026-08-01T00:00:00.000Z',
            activeAssignmentsCount: 2,
            departmentId: 'dept-1',
            officeId: 'off-1',
            department: { id: 'dept-1', name: 'Teknologi Informasi', code: 'TI' },
            officeLocation: { id: 'off-1', name: 'PLN UID Aceh' },
          },
        ]}
        alert={dummyAlert}
      />,
    );

    expect(html).toContain('href="/hr_admin/supervisors/sup-123"');
    expect(html).toContain('Hendra Wijaya');
  });

  it('links ReceptionistTable rows directly to /hr_admin/receptionists/[id]', () => {
    const html = renderToStaticMarkup(
      <ReceptionistTable
        receptionists={[
          {
            id: 'rec-456',
            fullName: 'Siti Aminah',
            email: 'siti@pln.co.id',
            isActive: true,
            avatarFileId: null,
            createdAt: '2026-08-05T00:00:00.000Z',
            officeId: 'off-1',
            departmentId: null,
            officeLocation: { id: 'off-1', name: 'PLN UID Aceh' },
          },
        ]}
        offices={[{ id: 'off-1', name: 'PLN UID Aceh' } as never]}
        onEdit={() => {}}
        onDelete={() => {}}
        alert={dummyAlert}
      />,
    );

    expect(html).toContain('href="/hr_admin/receptionists/rec-456"');
    expect(html).toContain('Siti Aminah');
  });

  it('renders SupervisorDetailSection with placement, KPIs, evaluation link, past assignments, and audit logs', () => {
    const html = renderToStaticMarkup(
      <SupervisorDetailSection
        supervisor={{
          id: 'sup-123',
          fullName: 'Hendra Wijaya',
          email: 'hendra@pln.co.id',
          isActive: true,
          emailVerified: true,
          emailVerifiedAt: '2026-08-01T02:00:00.000Z',
          lastLoginAt: '2026-12-19T01:00:00.000Z',
          lastActiveAt: '2026-12-19T04:00:00.000Z',
          avatarFileId: null,
          createdAt: '2026-08-01T00:00:00.000Z',
          activeAssignmentsCount: 1,
          departmentId: 'dept-1',
          officeId: 'off-1',
          department: { id: 'dept-1', name: 'Teknologi Informasi', code: 'TI' },
          officeLocation: {
            id: 'off-1',
            name: 'PLN UID Aceh',
            address: 'Jl. Daud Beureueh No. 172',
          },
          assignments: [
            {
              id: 'asg-1',
              internshipId: 'int-1',
              supervisorId: 'sup-123',
              assignedById: 'hr-1',
              assignedAt: '2026-09-01T00:00:00.000Z',
              endedAt: null,
              isActive: true,
              internship: {
                id: 'int-1',
                status: 'ACTIVE',
                actualStartDate: '2026-09-01',
                actualEndDate: '2026-12-20',
                intern: {
                  id: 'u-1',
                  fullName: 'Mulia Andiki',
                  email: 'mulia@simad.local',
                  studentNumber: '210810701001',
                },
                department: { id: 'dept-1', name: 'Teknologi Informasi' },
                evaluation: {
                  id: 'eval-1',
                  status: 'FINAL',
                  finalScore: 91.5,
                  grade: 'A',
                  submittedAt: '2026-12-15T00:00:00.000Z',
                },
              },
            },
          ],
          pastAssignments: [],
          summary: {
            totalAssignmentsCount: 2,
            activeAssignmentsCount: 1,
            completedInternshipsCount: 1,
            evaluationsTotalCount: 2,
            evaluationsFinalCount: 1,
          },
        }}
        offices={[]}
        approvedApplications={[]}
        auditLogs={[
          {
            id: 'log-1',
            module: 'EVALUATION',
            action: 'FINALIZE_SCORE',
            tableName: 'internship_evaluations',
            recordId: 'eval-1',
            oldData: null,
            newData: null,
            ipAddress: '127.0.0.1',
            userAgent: 'Chrome',
            createdAt: '2026-12-15T02:00:00.000Z',
            user: { id: 'sup-123', fullName: 'Hendra Wijaya', email: 'hendra@pln.co.id' },
          },
        ]}
        isAuditPending={false}
        isAuditError={false}
        onRetryAudit={() => {}}
        assignOpen={false}
        internshipId=""
        isAssigning={false}
        isRemoving={false}
        onOpenAssign={() => {}}
        onCloseAssign={() => {}}
        onInternshipIdChange={() => {}}
        onSubmitAssign={() => {}}
        onRemoveAssignment={() => {}}
        formOpen={false}
        formData={{
          fullName: 'Hendra Wijaya',
          email: 'hendra@pln.co.id',
          officeId: 'off-1',
          departmentId: 'dept-1',
          password: '',
          isActive: true,
        }}
        showPassword={false}
        setShowPassword={() => {}}
        isSavingForm={false}
        onOpenEdit={() => {}}
        onCloseForm={() => {}}
        onChangeForm={() => {}}
        onSubmitForm={() => {}}
        onDelete={() => {}}
      />,
    );

    expect(html).toContain('Kembali ke Daftar Mentor');
    expect(html).toContain('Surel Terverifikasi');
    expect(html).toContain('PLN UID Aceh');
    expect(html).toContain('Kode: TI');
    expect(html).toContain('href="/hr_admin/evaluations/int-1"');
    expect(html).toContain('Rincian Nilai');
    expect(html).not.toContain('bg-emerald-50 ');
  });

  it('renders ReceptionistDetailSection with office overview KPIs, attendance schedule, departments, and audit logs', () => {
    const html = renderToStaticMarkup(
      <ReceptionistDetailSection
        receptionist={{
          id: 'rec-456',
          fullName: 'Siti Aminah',
          email: 'siti@pln.co.id',
          isActive: true,
          emailVerified: true,
          emailVerifiedAt: '2026-08-10T03:00:00.000Z',
          lastLoginAt: '2026-12-20T01:00:00.000Z',
          lastActiveAt: '2026-12-20T02:00:00.000Z',
          avatarFileId: null,
          createdAt: '2026-08-10T02:00:00.000Z',
          officeId: 'off-1',
          departmentId: null,
          officeLocation: {
            id: 'off-1',
            name: 'PLN UID Aceh',
            address: 'Jl. Tgk. H. Daud Beureueh No. 172',
            radiusMeter: 150,
          },
          officeDepartments: [
            { id: 'dept-1', name: 'Teknologi Informasi', code: 'TI' },
            { id: 'dept-2', name: 'Perencanaan', code: 'REN' },
          ],
          officeAttendanceSetting: {
            checkInStart: '06:30',
            checkInEnd: '09:30',
            lateAfter: '08:00',
            checkOutStart: '16:30',
            checkOutEnd: '19:00',
            allowWeekend: false,
            usingDefaultSchedule: false,
          },
          officeOverview: {
            activeInternsCount: 8,
            pendingApplicationsCount: 3,
            approvedApplicationsCount: 12,
            totalInternsCount: 20,
            departmentsCount: 2,
            recordedActionsCount: 5,
          },
        }}
        offices={[]}
        auditLogs={[]}
        isAuditPending={false}
        isAuditError={false}
        onRetryAudit={() => {}}
        formOpen={false}
        formData={{
          fullName: 'Siti Aminah',
          email: 'siti@pln.co.id',
          officeId: 'off-1',
          password: '',
          isActive: true,
        }}
        showPassword={false}
        setShowPassword={() => {}}
        isSavingForm={false}
        onOpenEdit={() => {}}
        onCloseForm={() => {}}
        onChangeForm={() => {}}
        onSubmitForm={() => {}}
        onDelete={() => {}}
      />,
    );

    expect(html).toContain('Kembali ke Daftar Resepsionis');
    expect(html).toContain('Radius absensi unit: 150 meter');
    expect(html).toContain('06:30 – 09:30');
    expect(html).toContain('Teknologi Informasi');
    expect(html).toContain('Peserta Aktif Kantor');
    expect(html).toContain('Riwayat Aktivitas Akun (Log Audit)');
  });
});
