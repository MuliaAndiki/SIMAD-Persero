'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { GenerateCertificateModal } from '@/components/organisms/certificate/GenerateCertificateModal';
import {
  ChangeDepartmentModal,
  ExtendInternshipModal,
  RescheduleStartDateModal,
} from '@/components/organisms/internship/InternshipActionModals';
import { InternshipsTable } from '@/components/organisms/internship/InternshipsTable';
import type { DepartmentResponse } from '@/types/api/department.types';
import type { InternshipResponse } from '@/types/api/internship.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { SupervisorResponse } from '@/types/api/supervisor.types';
import { AlertCircle, Loader2, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';

export interface InternshipsSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isActionPending?: boolean;
  isError: boolean;
  errorMessage?: string;
  internships: InternshipResponse[];
  statusFilter: string;
  officeFilter?: string;
  departmentFilter?: string;
  keyword: string;
  departments?: DepartmentResponse[];
  offices?: OfficeResponse[];
  supervisors?: SupervisorResponse[];
  page?: number;
  totalPages?: number;
  total?: number;
}

export interface InternshipsSectionActions {
  onRetry?: () => void;
  onStatusChange: (status: string) => void;
  onOfficeChange?: (officeId: string) => void;
  onDepartmentChange?: (deptId: string) => void;
  onResetFilters?: () => void;
  onKeywordChange: (keyword: string) => void;
  onPageChange?: (page: number) => void;
  onSearch: () => void;
  // Control actions
  onStart?: (id: string) => void;
  onFinish?: (id: string) => void;
  onExtendSubmit?: (id: string, data: { newEndDate: string; reason: string }) => Promise<void>;
  onRescheduleStartDateSubmit?: (
    id: string,
    data: { newStartDate: string; reason?: string },
  ) => Promise<void>;
  onChangeDepartmentSubmit?: (
    id: string,
    data: { departmentId: string; officeLocationId: string; supervisorId: string },
  ) => Promise<void>;
  onGenerateCertSubmit?: (internshipId: string) => Promise<void>;
  onArchive?: (id: string) => void;
}

export interface InternshipsSectionProps {
  state: InternshipsSectionState;
  actions: InternshipsSectionActions;
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'Semua Status' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'CERTIFICATE_GENERATED', label: 'Sertifikat Dibuat' },
  { value: 'ARCHIVED', label: 'Diarsipkan' },
];

export function InternshipsSection({ state, actions }: InternshipsSectionProps) {
  // Local state for modals
  const [selectedInternship, setSelectedInternship] = useState<InternshipResponse | null>(null);
  const [extendOpen, setExtendOpen] = useState(false);
  const [rescheduleStartDateOpen, setRescheduleStartDateOpen] = useState(false);
  const [changeDeptOpen, setChangeDeptOpen] = useState(false);
  const [generateCertOpen, setGenerateCertOpen] = useState(false);

  const handleOpenExtend = (internship: InternshipResponse) => {
    setSelectedInternship(internship);
    setExtendOpen(true);
  };

  const handleOpenRescheduleStartDate = (internship: InternshipResponse) => {
    setSelectedInternship(internship);
    setRescheduleStartDateOpen(true);
  };

  const handleOpenChangeDept = (internship: InternshipResponse) => {
    setSelectedInternship(internship);
    setChangeDeptOpen(true);
  };

  const handleOpenGenerateCert = (internship: InternshipResponse) => {
    setSelectedInternship(internship);
    setGenerateCertOpen(true);
  };

  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const activeDropdownCount = [
    Boolean(state.officeFilter),
    Boolean(state.departmentFilter),
    Boolean(state.statusFilter),
  ].filter(Boolean).length;

  const hasActiveFilter = Boolean(
    state.statusFilter || state.officeFilter || state.departmentFilter || state.keyword,
  );

  const isInitialLoading = state.isPending && state.internships.length === 0;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">Magang (Pusat Kontrol)</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Kelola siklus hidup magang peserta: mulai, selesaikan, perpanjang, ubah departemen,
          tugaskan supervisor, hingga terbitkan sertifikat.
        </p>
      </header>

      <div className="flex flex-col gap-2.5 @wide/main:flex-row @wide/main:items-center">
        {/* Search Input + Mobile Filter Toggle */}
        <div className="flex items-center gap-2 @wide/main:flex-1">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={state.keyword}
              onChange={(e) => actions.onKeywordChange(e.target.value)}
              placeholder="Cari nama, NIM, email, kantor, departemen…"
              aria-label="Cari peserta magang"
              className="h-9 pointer-coarse:h-11 pl-9 pr-10 text-base md:text-sm"
            />
            {state.isFetching ? (
              <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
            ) : state.keyword ? (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => actions.onKeywordChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex size-7 pointer-coarse:size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>

          <Button
            type="button"
            variant={showMobileFilters || activeDropdownCount > 0 ? 'secondary' : 'outline'}
            onClick={() => setShowMobileFilters((prev) => !prev)}
            aria-expanded={showMobileFilters}
            className="min-h-9 shrink-0 gap-1.5 px-3 text-xs pointer-coarse:min-h-11 @xl/main:hidden"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Filter{activeDropdownCount > 0 ? ` (${activeDropdownCount})` : ''}</span>
          </Button>
        </div>

        {/* Dropdown Filters (collapsible di mobile <@xl/main) */}
        <div
          className={`${showMobileFilters ? 'grid' : 'hidden'} grid-cols-1 gap-2.5 @xl/main:grid @xl/main:grid-cols-3 @wide/main:flex @wide/main:items-center`}
        >
          {/* Filter Kantor */}
          <Select
            value={state.officeFilter || 'all'}
            onValueChange={(value) => actions.onOfficeChange?.(value === 'all' ? '' : value)}
          >
            <SelectTrigger
              aria-label="Filter kantor"
              className="h-9 pointer-coarse:h-11 w-full @wide/main:w-44"
            >
              <SelectValue placeholder="Semua Kantor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Kantor</SelectItem>
              {state.offices?.map((office) => (
                <SelectItem key={office.id} value={office.id}>
                  {office.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filter Departemen */}
          <Select
            value={state.departmentFilter || 'all'}
            onValueChange={(value) => actions.onDepartmentChange?.(value === 'all' ? '' : value)}
          >
            <SelectTrigger
              aria-label="Filter departemen"
              className="h-9 pointer-coarse:h-11 w-full @wide/main:w-44"
            >
              <SelectValue placeholder="Semua Departemen" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Departemen</SelectItem>
              {state.departments?.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filter Status */}
          <Select
            value={state.statusFilter || 'all'}
            onValueChange={(value) => actions.onStatusChange(value === 'all' ? '' : value)}
          >
            <SelectTrigger
              aria-label="Filter status magang"
              className="h-9 pointer-coarse:h-11 w-full @wide/main:w-40"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Reset Filter Button */}
          {hasActiveFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => actions.onResetFilters?.()}
              className="min-h-9 pointer-coarse:min-h-11 w-full justify-center gap-1.5 text-xs @xl/main:col-span-3 @xl/main:w-fit @wide/main:w-auto @wide/main:shrink-0"
            >
              <RotateCcw className="size-3.5" />
              Reset Filter
            </Button>
          )}
        </div>
      </div>

      {isInitialLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data peserta magang..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="flex min-w-0 flex-col gap-1 text-destructive">
              <p className="font-semibold">Gagal memuat data magang</p>
              <p className="break-words opacity-90">
                {state.errorMessage || 'Terjadi kesalahan saat mengambil data magang.'}
              </p>
            </div>
          </div>
          {actions.onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onRetry}
              className="gap-1.5"
            >
              <RotateCcw className="size-3.5" />
              Coba Lagi
            </Button>
          ) : null}
        </div>
      ) : (
        <InternshipsTable
          internships={state.internships}
          page={state.page}
          totalPages={state.totalPages}
          total={state.total}
          hasActiveFilter={hasActiveFilter}
          onResetFilters={actions.onResetFilters}
          onPageChange={actions.onPageChange}
          onStart={actions.onStart}
          onFinish={actions.onFinish}
          onOpenExtend={handleOpenExtend}
          onOpenRescheduleStartDate={handleOpenRescheduleStartDate}
          onOpenChangeDept={handleOpenChangeDept}
          onOpenGenerateCert={handleOpenGenerateCert}
          onArchive={actions.onArchive}
        />
      )}

      {/* Action Modals */}
      <ExtendInternshipModal
        open={extendOpen}
        isPending={Boolean(state.isActionPending)}
        internship={selectedInternship}
        onClose={() => setExtendOpen(false)}
        onSubmit={async (data) => {
          if (selectedInternship && actions.onExtendSubmit) {
            await actions.onExtendSubmit(selectedInternship.id, data);
          }
        }}
      />

      <RescheduleStartDateModal
        open={rescheduleStartDateOpen}
        isPending={Boolean(state.isActionPending)}
        internship={selectedInternship}
        onClose={() => setRescheduleStartDateOpen(false)}
        onSubmit={async (data) => {
          if (selectedInternship && actions.onRescheduleStartDateSubmit) {
            await actions.onRescheduleStartDateSubmit(selectedInternship.id, data);
          }
        }}
      />

      <ChangeDepartmentModal
        open={changeDeptOpen}
        isPending={Boolean(state.isActionPending)}
        internship={selectedInternship}
        departments={state.departments ?? []}
        offices={state.offices ?? []}
        supervisors={state.supervisors ?? []}
        onClose={() => setChangeDeptOpen(false)}
        onSubmit={async (data) => {
          if (selectedInternship && actions.onChangeDepartmentSubmit) {
            await actions.onChangeDepartmentSubmit(selectedInternship.id, data);
          }
        }}
      />

      <GenerateCertificateModal
        open={generateCertOpen}
        isPending={Boolean(state.isActionPending)}
        internship={selectedInternship}
        onClose={() => setGenerateCertOpen(false)}
        onSubmit={async (internshipId) => {
          if (actions.onGenerateCertSubmit) {
            await actions.onGenerateCertSubmit(internshipId);
          }
        }}
      />
    </section>
  );
}
