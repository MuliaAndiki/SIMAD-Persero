'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { QuotaTable } from '@/components/organisms/quota/QuotaTable';
import type { DepartmentResponse } from '@/types/api/department.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { QuotaItem } from '@/types/api/quota.types';
import {
  AlertCircle,
  Building2,
  Filter,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  Users,
} from 'lucide-react';
import Link from 'next/link';

export interface QuotasSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  quotas: QuotaItem[];
  offices: OfficeResponse[];
  departments: DepartmentResponse[];
  selectedOfficeId: string;
  selectedDepartmentId: string;
}

export interface QuotasSectionActions {
  onOfficeFilterChange: (officeId: string) => void;
  onDepartmentFilterChange: (deptId: string) => void;
  onDelete: (quota: QuotaItem) => void | Promise<void>;
  onToggleActive?: (quota: QuotaItem) => void | Promise<void>;
  onRetry?: () => void;
  onResetFilter?: () => void;
}

export interface QuotasSectionProps {
  state: QuotasSectionState;
  actions: QuotasSectionActions;
}

export function QuotasSection({ state, actions }: QuotasSectionProps) {
  const isInitialLoading = state.isPending && state.quotas.length === 0;
  const hasFilter = state.selectedOfficeId !== 'ALL' || state.selectedDepartmentId !== 'ALL';

  const totalCapacity = state.quotas.reduce((acc, q) => acc + (q.totalCapacity || 0), 0);
  const totalActiveQuotas = state.quotas.filter((q) => q.isActive).length;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <div className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center @2xl/main:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground @xl/main:text-2xl">
            <Users className="size-5 sm:size-6 shrink-0 text-primary" />
            <span>Manajemen Kuota Magang Kantor</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Tentukan kuota master per kantor cabang PLN dan kelola alokasi slot setiap
            bidang/divisi.
          </p>
        </div>
        <Button
          asChild
          className="min-h-9 w-full shrink-0 gap-2 pointer-coarse:min-h-11 @2xl/main:w-auto"
        >
          <Link href="/hr_admin/quotas/create">
            <Plus className="size-4" />
            Tambah Kuota Kantor
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs transition-colors hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Kuota</span>
              <span className="hidden sm:inline">Total Kuota Master</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Users className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums leading-tight">
                {totalCapacity}
              </span>
              <span className="hidden sm:inline text-xs text-muted-foreground">Slot Kuota</span>
            </div>
            <span className="truncate text-[10px] sm:text-xs text-muted-foreground">
              <span className="sm:hidden">Slot</span>
              <span className="hidden sm:inline">Seluruh Unit PLN</span>
            </span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs transition-colors hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Aktif</span>
              <span className="hidden sm:inline">Periode Kuota Aktif</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Building2 className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-300 leading-tight">
                {totalActiveQuotas}
              </span>
              <span className="text-[10px] sm:text-xs text-muted-foreground">
                / {state.quotas.length}
              </span>
            </div>
            <span className="hidden sm:inline text-xs text-muted-foreground">Status Aktif</span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs transition-colors hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Kantor</span>
              <span className="hidden sm:inline">Unit Kantor Terdaftar</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300">
              <MapPin className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums leading-tight">
              {state.offices.length}
            </span>
            <span className="truncate text-[10px] sm:text-xs text-muted-foreground">
              <span className="sm:hidden">Unit</span>
              <span className="hidden sm:inline">Lokasi Kantor Cabang</span>
            </span>
          </div>
        </Card>
      </div>

      <Card className="gap-2.5 p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-2 sm:gap-3 @2xl/main:flex @2xl/main:flex-wrap @2xl/main:items-center">
          <div className="hidden shrink-0 items-center gap-2 text-sm font-medium text-muted-foreground @2xl/main:flex">
            <Filter className="size-4" />
            <span>Filter:</span>
          </div>

          <div className="w-full @2xl/main:w-64">
            <Select value={state.selectedOfficeId} onValueChange={actions.onOfficeFilterChange}>
              <SelectTrigger className="h-9 w-full pointer-coarse:h-11">
                <SelectValue placeholder="Semua Kantor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Kantor</SelectItem>
                {state.offices.map((office) => (
                  <SelectItem key={office.id} value={office.id}>
                    {office.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-full @2xl/main:w-64">
            <Select
              value={state.selectedDepartmentId}
              onValueChange={actions.onDepartmentFilterChange}
            >
              <SelectTrigger className="h-9 w-full pointer-coarse:h-11">
                <SelectValue placeholder="Semua Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Departemen</SelectItem>
                {state.departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasFilter && actions.onResetFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onResetFilter}
              className="col-span-2 min-h-9 w-full @2xl/main:col-span-1 @2xl/main:w-auto pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset Filter
            </Button>
          )}

          {state.isFetching && (
            <div className="col-span-2 flex items-center gap-2 text-xs text-muted-foreground @2xl/main:ml-auto">
              <Loader2 className="size-3.5 animate-spin" />
              <span>Memuat data...</span>
            </div>
          )}
        </div>
      </Card>

      {isInitialLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data kuota kantor..." />
        </Card>
      ) : state.isError ? (
        <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/5 p-5 text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <h4 className="text-sm font-semibold">Gagal memuat kuota</h4>
              <p className="mt-0.5 break-words text-xs text-destructive/90">
                {state.errorMessage ?? 'Terjadi kesalahan saat mengambil data kuota.'}
              </p>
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
        </Card>
      ) : (
        <QuotaTable
          quotas={state.quotas}
          onDelete={actions.onDelete}
          onToggleActive={actions.onToggleActive}
          onResetFilter={hasFilter ? actions.onResetFilter : undefined}
        />
      )}
    </section>
  );
}
