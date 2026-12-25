'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { AttendanceDetailField } from '@/components/organisms/attendance/AttendanceDetailField';
import { AttendanceLogsTable } from '@/components/organisms/attendance/AttendanceLogsTable';
import { AttendanceMethodPair } from '@/components/organisms/attendance/AttendanceMethodBadge';
import { AttendanceOverridesList } from '@/components/organisms/attendance/AttendanceOverridesList';
import { AttendanceStatusBadge } from '@/components/organisms/attendance/AttendanceStatusBadge';
import { AttendanceViolationsList } from '@/components/organisms/attendance/AttendanceViolationsList';
import {
  OverrideAttendanceDialog,
  type OverrideAttendanceFormField,
  type OverrideAttendanceFormState,
} from '@/components/organisms/attendance/OverrideAttendanceDialog';
import { formatDateTime, formatMinutes } from '@/components/organisms/attendance/attendance-format';
import type { AttendanceDetailResponse } from '@/types/api/attendance.types';
import { AlertCircle, ArrowLeft, Download, Loader2, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';

export interface AttendanceDetailSectionState {
  isPending: boolean;
  isExportPending?: boolean;
  isError: boolean;
  errorMessage?: string;
  detail: AttendanceDetailResponse | null;
  overrideOpen: boolean;
  overrideForm: OverrideAttendanceFormState;
  isOverridePending: boolean;
}

export interface AttendanceDetailSectionActions {
  onRetry?: () => void;
  onExport?: () => void;
  onOpenOverride: () => void;
  onCloseOverride: () => void;
  onOverrideFieldChange: (field: OverrideAttendanceFormField, value: string) => void;
  onSubmitOverride: () => void | Promise<void>;
}

export interface AttendanceDetailSectionProps {
  state: AttendanceDetailSectionState;
  actions: AttendanceDetailSectionActions;
}

/**
 * AttendanceDetailSection — komposisi detail absensi peserta (supervisor).
 * Murni presentasi: tanpa fetch API, tanpa state fitur, tanpa komponen besar.
 * Kartu info disusun dari organism detail field; log/override/violation
 * di-extract ke organism masing-masing.
 */
export function AttendanceDetailSection({ state, actions }: AttendanceDetailSectionProps) {
  const detail = state.detail;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="w-fit -ml-2 min-h-9 pointer-coarse:min-h-11"
          >
            <Link href="/supervisor/attendance">
              <ArrowLeft className="size-4" />
              <span className="sm:hidden">Kembali</span>
              <span className="hidden sm:inline">Kembali ke Daftar Absensi</span>
            </Link>
          </Button>
          {actions.onExport && (
            <Button
              variant="outline"
              size="sm"
              onClick={actions.onExport}
              disabled={state.isExportPending || state.isPending}
              className="shrink-0 min-h-9 pointer-coarse:min-h-11"
            >
              {state.isExportPending ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Download className="mr-1.5 size-4" />
              )}
              Ekspor Excel
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-0.5">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Detail Absensi</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Review absensi peserta dan lakukan override bila diperlukan.
          </p>
        </div>
      </header>

      {state.isPending ? (
        <Card className="p-0">
          <TableLoader label="Memuat detail absensi..." />
        </Card>
      ) : state.isError || !detail ? (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="flex flex-col gap-1 text-destructive">
            <p className="font-semibold">Gagal memuat detail absensi</p>
            <p className="opacity-90">{state.errorMessage}</p>
            {actions.onRetry ? (
              <Button variant="outline" size="sm" className="mt-2 w-fit" onClick={actions.onRetry}>
                Coba Lagi
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-wrap items-start justify-between gap-3 space-y-0 border-b">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <CardTitle className="min-w-0 break-words">
                  {detail.intern?.fullName ?? 'Peserta tidak ditemukan'}
                </CardTitle>
                <p className="min-w-0 break-words text-sm text-muted-foreground">
                  <span className="break-all">{detail.intern?.email ?? '-'}</span> ·{' '}
                  {detail.department?.name ?? '-'}
                </p>
              </div>
              <div className="shrink-0">
                <AttendanceStatusBadge status={detail.attendanceStatus} />
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3.5 sm:gap-4 @3xl/main:grid-cols-3">
              <AttendanceDetailField
                label="Tanggal Absensi"
                value={formatDateTime(detail.attendanceDate)}
              />
              <AttendanceDetailField
                label="Status Masuk"
                value={
                  detail.checkInStatus ? (
                    <AttendanceStatusBadge status={detail.checkInStatus} />
                  ) : (
                    '-'
                  )
                }
              />
              <AttendanceDetailField
                label="Status Pulang"
                value={
                  detail.checkOutStatus ? (
                    <AttendanceStatusBadge status={detail.checkOutStatus} />
                  ) : (
                    '-'
                  )
                }
              />
              <AttendanceDetailField label="Masuk" value={formatDateTime(detail.checkInAt)} />
              <AttendanceDetailField label="Pulang" value={formatDateTime(detail.checkOutAt)} />
              <AttendanceDetailField
                label="Durasi Kerja"
                value={formatMinutes(detail.totalWorkMinutes)}
              />
              <AttendanceDetailField
                label="Kanal Presensi"
                value={
                  detail.checkInMethod || detail.checkOutMethod ? (
                    <AttendanceMethodPair
                      checkInMethod={detail.checkInMethod}
                      checkOutMethod={detail.checkOutMethod}
                    />
                  ) : (
                    '-'
                  )
                }
              />
            </CardContent>
            {detail.notes ? (
              <CardContent>
                <AttendanceDetailField label="Catatan" value={detail.notes} />
              </CardContent>
            ) : null}
            <CardContent className="border-t pt-4">
              <Button
                onClick={actions.onOpenOverride}
                className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11"
              >
                <SlidersHorizontal className="size-4" />
                Override Status
              </Button>
            </CardContent>
          </Card>

          {(detail.logs?.length ?? 0) > 0 ? <AttendanceLogsTable logs={detail.logs ?? []} /> : null}

          {(detail.overrides?.length ?? 0) > 0 ? (
            <AttendanceOverridesList overrides={detail.overrides ?? []} />
          ) : null}

          {(detail.violations?.length ?? 0) > 0 ? (
            <AttendanceViolationsList violations={detail.violations ?? []} />
          ) : null}
        </>
      )}

      <OverrideAttendanceDialog
        open={state.overrideOpen}
        form={state.overrideForm}
        isSubmitting={state.isOverridePending}
        onFieldChange={actions.onOverrideFieldChange}
        onClose={actions.onCloseOverride}
        onSubmit={actions.onSubmitOverride}
      />
    </section>
  );
}
