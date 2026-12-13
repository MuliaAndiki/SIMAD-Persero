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
import { ApplicationTable } from '@/components/organisms/application/ApplicationTable';
import type { ApplicationResponse } from '@/types/api/application.types';
import { AlertCircle, Loader2, RotateCcw, Search, X } from 'lucide-react';

export interface ApplicationsSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  applications: ApplicationResponse[];
  statusFilter: string;
  keyword: string;
  page?: number;
  totalPages?: number;
  total?: number;
}

export interface ApplicationsSectionActions {
  onStatusChange: (status: string) => void;
  onKeywordChange: (keyword: string) => void;
  onPageChange?: (page: number) => void;
  onSearch: () => void;
  onSelectApplication: (id: string) => void;
  onReviewApplication: (app: ApplicationResponse) => void;
  onResetFilter?: () => void;
  onRetry?: () => void;
}

export interface ApplicationsSectionProps {
  state: ApplicationsSectionState;
  actions: ApplicationsSectionActions;
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'Semua Status' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUBMITTED', label: 'Diajukan' },
  { value: 'UNDER_REVIEW', label: 'Sedang Direview' },
  { value: 'RESUBMITTED', label: 'Diajukan Ulang' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'REJECTED', label: 'Ditolak' },
];

export function ApplicationsSection({ state, actions }: ApplicationsSectionProps) {
  const isInitialLoading = state.isPending && state.applications.length === 0;
  const hasFilter = Boolean(state.keyword || state.statusFilter);

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">Pengajuan Magang</h1>
        <p className="text-sm text-muted-foreground">
          Review dan kelola pengajuan magang dari calon peserta.
        </p>
      </header>

      <div className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={state.keyword}
            onChange={(e) => actions.onKeywordChange(e.target.value)}
            placeholder="Cari nama, email, atau nomor pengajuan…"
            aria-label="Cari pengajuan magang"
            className="h-9 pl-9 pr-10 text-base pointer-coarse:h-11 md:text-sm"
          />
          {state.isFetching ? (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          ) : state.keyword ? (
            <button
              type="button"
              onClick={() => actions.onKeywordChange('')}
              aria-label="Bersihkan kata kunci"
              className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-9"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={state.statusFilter || 'all'}
            onValueChange={(value) => actions.onStatusChange(value === 'all' ? '' : value)}
          >
            <SelectTrigger className="h-9 w-full pointer-coarse:h-11 @2xl/main:w-48">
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

          {hasFilter && actions.onResetFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onResetFilter}
              className="min-h-9 w-full @xl/main:w-auto pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset Filter
            </Button>
          )}
        </div>
      </div>

      {isInitialLoading ? (
        <Card>
          <TableLoader label="Memuat data pengajuan..." />
        </Card>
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
      ) : (
        <ApplicationTable
          applications={state.applications}
          page={state.page}
          totalPages={state.totalPages}
          total={state.total}
          onPageChange={actions.onPageChange}
          onSelectApplication={actions.onSelectApplication}
          onReviewApplication={actions.onReviewApplication}
          onResetFilter={hasFilter ? actions.onResetFilter : undefined}
        />
      )}
    </section>
  );
}
