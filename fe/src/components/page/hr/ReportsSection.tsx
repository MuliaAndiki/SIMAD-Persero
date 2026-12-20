'use client';

import { Button } from '@/components/atoms/button';
import { AttendanceReportTable } from '@/components/organisms/reporting/AttendanceReportTable';
import { CertificatesReportTable } from '@/components/organisms/reporting/CertificatesReportTable';
import { DashboardReportGrid } from '@/components/organisms/reporting/DashboardReportGrid';
import { InternshipsReportTable } from '@/components/organisms/reporting/InternshipsReportTable';
import type { InternshipResponse } from '@/types/api/internship.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type {
  AttendanceReportRow,
  CertificateReportRow,
  DashboardReportData,
  InternshipReportRow,
} from '@/types/api/reporting.types';
import { Archive, BarChart3, CalendarCheck, ScrollText, Users } from 'lucide-react';
import Link from 'next/link';

export type ReportsTab = 'attendance' | 'internships' | 'certificates' | 'dashboard';

export interface ReportsSectionState {
  activeTab: ReportsTab;
  attendance: AttendanceReportRow[];
  isAttendancePending: boolean;
  isAttendanceError: boolean;
  attendanceErrorMessage?: string;
  attendancePage: number;
  attendanceTotalPages: number;
  attendanceTotalItems: number;
  attendanceLimit: number;
  internships: InternshipReportRow[];
  isInternshipsPending: boolean;
  isInternshipsError: boolean;
  internshipsErrorMessage?: string;
  certificates: CertificateReportRow[];
  isCertificatesPending: boolean;
  isCertificatesError: boolean;
  certificatesErrorMessage?: string;
  dashboard: DashboardReportData | null;
  isDashboardPending: boolean;
  isDashboardError: boolean;
  dashboardErrorMessage?: string;
  offices: OfficeResponse[];
  departments?: Array<{ id: string; name: string | null }>;
  allInternships: InternshipResponse[];
  selectedOfficeId: string;
  selectedDepartmentId: string;
  selectedInternshipId: string;
  selectedMonth?: number;
  selectedYear?: number;
}

export interface ReportsSectionActions {
  onTabChange: (tab: ReportsTab) => void;
  onRetry: (tab: ReportsTab) => void;
  onSelectOffice: (id: string) => void;
  onSelectDepartment: (id: string) => void;
  onSelectInternship: (id: string) => void;
  onSelectMonth: (month?: number) => void;
  onSelectYear: (year?: number) => void;
  onResetAttendanceFilter: () => void;
  onQueryAll?: () => void;
  onAttendancePageChange: (page: number) => void;
  onAttendanceLimitChange?: (limit: number) => void;
}

export interface ReportsSectionProps {
  state: ReportsSectionState;
  actions: ReportsSectionActions;
}

const TABS: { value: ReportsTab; label: string; icon: typeof BarChart3 }[] = [
  { value: 'attendance', label: 'Absensi', icon: CalendarCheck },
  { value: 'internships', label: 'Peserta Magang', icon: Users },
  { value: 'certificates', label: 'Sertifikat', icon: ScrollText },
  { value: 'dashboard', label: 'Ringkasan', icon: BarChart3 },
];

export function ReportsSection({ state, actions }: ReportsSectionProps) {
  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex items-start justify-between gap-2 @xl/main:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Laporan</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Rekap absensi, peserta magang, sertifikat, dan ringkasan sistem.
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="shrink-0 min-h-9 pointer-coarse:min-h-11 gap-1.5"
        >
          <Link href="/hr_admin/archives">
            <Archive className="size-4" />
            <span className="sm:hidden">Alumni</span>
            <span className="hidden sm:inline">Buka Arsip Alumni</span>
          </Link>
        </Button>
      </header>

      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none sm:flex-wrap sm:gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = state.activeTab === tab.value;
          return (
            <Button
              key={tab.value}
              variant={isActive ? 'default' : 'outline'}
              size="sm"
              onClick={() => actions.onTabChange(tab.value)}
              className="min-h-9 shrink-0 pointer-coarse:min-h-11 gap-1.5 px-3 text-xs sm:text-sm"
            >
              <Icon className="size-3.5 sm:size-4" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      {state.activeTab === 'attendance' && (
        <AttendanceReportTable
          rows={state.attendance}
          isPending={state.isAttendancePending}
          isError={state.isAttendanceError}
          errorMessage={state.attendanceErrorMessage}
          onRetry={() => actions.onRetry('attendance')}
          offices={state.offices}
          allInternships={state.allInternships}
          selectedOfficeId={state.selectedOfficeId}
          selectedDepartmentId={state.selectedDepartmentId}
          selectedInternshipId={state.selectedInternshipId}
          selectedMonth={state.selectedMonth}
          selectedYear={state.selectedYear}
          page={state.attendancePage}
          totalPages={state.attendanceTotalPages}
          totalItems={state.attendanceTotalItems}
          limit={state.attendanceLimit}
          onPageChange={actions.onAttendancePageChange}
          onLimitChange={actions.onAttendanceLimitChange}
          onSelectOffice={actions.onSelectOffice}
          onSelectDepartment={actions.onSelectDepartment}
          onSelectInternship={actions.onSelectInternship}
          onSelectMonth={actions.onSelectMonth}
          onSelectYear={actions.onSelectYear}
          onResetFilter={actions.onResetAttendanceFilter}
          onQueryAll={actions.onQueryAll}
        />
      )}

      {state.activeTab === 'internships' && (
        <InternshipsReportTable
          rows={state.internships}
          offices={state.offices}
          departments={state.departments ?? []}
          isPending={state.isInternshipsPending}
          isError={state.isInternshipsError}
          errorMessage={state.internshipsErrorMessage}
          onRetry={() => actions.onRetry('internships')}
        />
      )}
      {state.activeTab === 'certificates' && (
        <CertificatesReportTable
          rows={state.certificates}
          offices={state.offices}
          departments={state.departments ?? []}
          isPending={state.isCertificatesPending}
          isError={state.isCertificatesError}
          errorMessage={state.certificatesErrorMessage}
          onRetry={() => actions.onRetry('certificates')}
        />
      )}
      {state.activeTab === 'dashboard' && (
        <DashboardReportGrid
          data={state.dashboard}
          isPending={state.isDashboardPending}
          isError={state.isDashboardError}
          errorMessage={state.dashboardErrorMessage}
          onRetry={() => actions.onRetry('dashboard')}
        />
      )}
    </section>
  );
}
