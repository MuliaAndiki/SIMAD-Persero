'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/atoms/sheet';
import {
  ApplicationApproveForm,
  type ApproveApplicationFormField,
  type ApproveApplicationFormState,
  type ApproveQuotaStatus,
} from '@/components/organisms/application/ApplicationApproveForm';
import {
  ApplicationRejectForm,
  type RejectApplicationFormField,
  type RejectApplicationFormState,
} from '@/components/organisms/application/ApplicationRejectForm';
import { ApplicationReviewDetail } from '@/components/organisms/application/ApplicationReviewDetail';
import { QuotaScheduleSidebar } from '@/components/organisms/application/QuotaScheduleSidebar';
import type { ApplicationResponse } from '@/types/api/application.types';
import type { DepartmentResponse } from '@/types/api/department.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { QuotaAvailabilityResult } from '@/types/api/quota.types';
import type { SupervisorResponse } from '@/types/api/supervisor.types';
import { AlertCircle, ArrowLeft, CalendarClock, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export type ApplicationReviewMode = 'view' | 'approve' | 'reject';

export interface ApplicationReviewQuotaContext {
  officeId: string;
  officeName?: string | null;
  departmentId: string;
  startDate: string;
  endDate: string;
  durationLabel?: string | null;
  officeAvailability?: QuotaAvailabilityResult | null;
  isOfficeLoading: boolean;
  allOfficesAvailability?: QuotaAvailabilityResult | null;
  isAllOfficesLoading: boolean;
  quotaStatus?: ApproveQuotaStatus;
}

export interface ApplicationReviewSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  detail: ApplicationResponse | null;
  mode: ApplicationReviewMode;
  isApproving: boolean;
  isRejecting: boolean;
  departments: DepartmentResponse[];
  offices: OfficeResponse[];
  supervisors: SupervisorResponse[];
  approveForm: ApproveApplicationFormState;
  rejectForm: RejectApplicationFormState;
  quotaContext: ApplicationReviewQuotaContext;
}

export interface ApplicationReviewSectionActions {
  onOpenApprove: () => void;
  onOpenReject: () => void;
  onBackToView: () => void;
  onApproveFieldChange: (field: ApproveApplicationFormField, value: string) => void;
  onRejectFieldChange: (field: RejectApplicationFormField, value: string) => void;
  onSelectSidebarOffice: (officeId: string) => void;
  onSelectSidebarDepartment: (departmentId: string) => void;
  onApplySuggestedStartDate: (isoDate: string) => void;
  onSubmitApprove: () => void | Promise<void>;
  onSubmitReject: () => void | Promise<void>;
  onRetry?: () => void;
}

export interface ApplicationReviewSectionProps {
  state: ApplicationReviewSectionState;
  actions: ApplicationReviewSectionActions;
}

export function ApplicationReviewSection({ state, actions }: ApplicationReviewSectionProps) {
  const [quotaSheetOpen, setQuotaSheetOpen] = useState(false);

  const avail = state.quotaContext.officeAvailability;
  const hasAvailStats = avail && typeof avail.totalAvailable === 'number';

  return (
    <section className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-3">
        <Link
          href="/hr_admin/applications"
          className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>Kembali ke Daftar Pengajuan</span>
        </Link>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Detail Pengajuan Magang</h1>
          <p className="text-sm text-muted-foreground">
            Review pengajuan, pantau kuota kantor & jadwal keluar peserta, lalu tetapkan tanggal
            masuk.
          </p>
        </div>
      </header>

      {state.isPending ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Card className="xl:col-span-7 h-72 animate-pulse bg-muted/20" />
          <Card className="xl:col-span-5 h-72 animate-pulse bg-muted/20" />
        </div>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="flex min-w-0 flex-col gap-1 text-destructive">
              <p className="font-semibold">Gagal memuat data pengajuan</p>
              <p className="break-words opacity-90">{state.errorMessage}</p>
            </div>
          </div>
          {actions.onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onRetry}
              className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      ) : state.detail ? (
        <>
          {/* Compact sticky quota strip untuk Mobile & Tablet (<1280px) */}
          <div className="xl:hidden sticky top-14 md:top-20 z-20 flex items-center justify-between gap-2 rounded-xl border bg-card/95 px-3 py-2 shadow-xs backdrop-blur-xs">
            <div className="flex min-w-0 flex-1 items-center gap-2 text-xs">
              <CalendarClock className="size-4 shrink-0 text-primary" />
              <span className="truncate font-semibold text-foreground">
                {state.quotaContext.officeName || 'Monitor Kuota'}
              </span>
              {hasAvailStats ? (
                <Badge
                  variant={avail.totalAvailable > 0 ? 'secondary' : 'destructive'}
                  className="shrink-0 text-[11px]"
                >
                  {avail.totalAvailable}/{avail.totalCapacity} slot
                </Badge>
              ) : null}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 shrink-0 pointer-coarse:min-h-11 text-xs"
              onClick={() => setQuotaSheetOpen(true)}
            >
              <span className="sm:hidden">Cek Kuota</span>
              <span className="hidden sm:inline">Lihat Kuota &amp; Jadwal Keluar</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Kolom Kiri: Detail Pengajuan / Form Persetujuan / Form Penolakan */}
            <Card className="xl:col-span-7 min-w-0 p-4 sm:p-6">
              {state.mode === 'approve' ? (
                <ApplicationApproveForm
                  departments={state.departments}
                  offices={state.offices}
                  supervisors={state.supervisors}
                  targetApplication={state.detail}
                  quotaStatus={state.quotaContext.quotaStatus}
                  form={state.approveForm}
                  isSubmitting={state.isApproving}
                  onFieldChange={actions.onApproveFieldChange}
                  onBack={actions.onBackToView}
                  onSubmit={actions.onSubmitApprove}
                />
              ) : state.mode === 'reject' ? (
                <ApplicationRejectForm
                  form={state.rejectForm}
                  isSubmitting={state.isRejecting}
                  onFieldChange={actions.onRejectFieldChange}
                  onBack={actions.onBackToView}
                  onSubmit={actions.onSubmitReject}
                />
              ) : (
                <ApplicationReviewDetail
                  app={state.detail}
                  onApprove={actions.onOpenApprove}
                  onReject={actions.onOpenReject}
                />
              )}
            </Card>

            {/* Kolom Kanan (Sticky di Desktop): Monitor Kuota & Jadwal Keluar Anak Magang */}
            <aside className="hidden xl:block xl:col-span-5 xl:sticky xl:top-6 min-w-0">
              <QuotaScheduleSidebar
                mode={state.mode}
                selectedOfficeId={state.quotaContext.officeId}
                selectedOfficeName={state.quotaContext.officeName}
                selectedDepartmentId={state.quotaContext.departmentId}
                startDate={state.quotaContext.startDate}
                endDate={state.quotaContext.endDate}
                durationLabel={state.quotaContext.durationLabel}
                officeAvailability={state.quotaContext.officeAvailability}
                isOfficeLoading={state.quotaContext.isOfficeLoading}
                allOfficesAvailability={state.quotaContext.allOfficesAvailability}
                isAllOfficesLoading={state.quotaContext.isAllOfficesLoading}
                onSelectOffice={actions.onSelectSidebarOffice}
                onSelectDepartment={actions.onSelectSidebarDepartment}
                onApplySuggestedDate={actions.onApplySuggestedStartDate}
              />
            </aside>
          </div>

          {quotaSheetOpen ? (
            <Sheet open={quotaSheetOpen} onOpenChange={setQuotaSheetOpen}>
              <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-6 pt-5">
                <SheetHeader className="p-0 pb-3 text-left">
                  <SheetTitle className="text-base">Monitor Kuota & Jadwal Keluar</SheetTitle>
                  <SheetDescription className="text-xs">
                    Pilih kantor atau tanggal masuk yang direkomendasikan tanpa menutup formulir.
                  </SheetDescription>
                </SheetHeader>
                <QuotaScheduleSidebar
                  mode={state.mode}
                  selectedOfficeId={state.quotaContext.officeId}
                  selectedOfficeName={state.quotaContext.officeName}
                  selectedDepartmentId={state.quotaContext.departmentId}
                  startDate={state.quotaContext.startDate}
                  endDate={state.quotaContext.endDate}
                  durationLabel={state.quotaContext.durationLabel}
                  officeAvailability={state.quotaContext.officeAvailability}
                  isOfficeLoading={state.quotaContext.isOfficeLoading}
                  allOfficesAvailability={state.quotaContext.allOfficesAvailability}
                  isAllOfficesLoading={state.quotaContext.isAllOfficesLoading}
                  onSelectOffice={actions.onSelectSidebarOffice}
                  onSelectDepartment={actions.onSelectSidebarDepartment}
                  onApplySuggestedDate={(date) => {
                    actions.onApplySuggestedStartDate(date);
                    setQuotaSheetOpen(false);
                  }}
                />
              </SheetContent>
            </Sheet>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
