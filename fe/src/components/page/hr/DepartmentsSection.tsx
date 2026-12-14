'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  DepartmentFormDialog,
  type DepartmentFormField,
  type DepartmentFormState,
} from '@/components/organisms/department/DepartmentFormDialog';
import { DepartmentTable } from '@/components/organisms/department/DepartmentTable';
import type { DepartmentResponse } from '@/types/api/department.types';
import { AlertCircle, Loader2, Plus, RotateCcw, Search, X } from 'lucide-react';

export interface DepartmentsSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  departments: DepartmentResponse[];
  keyword: string;
  formOpen: boolean;
  editing: DepartmentResponse | null;
  form: DepartmentFormState;
  isSaving: boolean;
}

export interface DepartmentsSectionActions {
  onKeywordChange: (keyword: string) => void;
  onSearch: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (department: DepartmentResponse) => void;
  onCloseForm: () => void;
  onFieldChange: (field: DepartmentFormField, value: string) => void;
  onSubmit: () => void | Promise<void>;
  onToggleActive: (department: DepartmentResponse) => void | Promise<void>;
  onRetry?: () => void;
  onResetFilter?: () => void;
}

export interface DepartmentsSectionProps {
  state: DepartmentsSectionState;
  actions: DepartmentsSectionActions;
}

export function DepartmentsSection({ state, actions }: DepartmentsSectionProps) {
  const isInitialLoading = state.isPending && state.departments.length === 0;
  const hasFilter = Boolean(state.keyword.trim());

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">Departemen</h1>
        <p className="text-sm text-muted-foreground">
          Kelola departemen tempat peserta magang ditempatkan.
        </p>
      </header>

      <div className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={state.keyword}
            onChange={(e) => actions.onKeywordChange(e.target.value)}
            placeholder="Cari kode / nama departemen…"
            aria-label="Cari departemen"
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
          <Button
            type="button"
            onClick={actions.onOpenCreate}
            className="min-h-9 w-full gap-1.5 @2xl/main:w-auto pointer-coarse:min-h-11"
          >
            <Plus className="size-4" />
            Tambah Departemen
          </Button>
        </div>
      </div>

      {isInitialLoading ? (
        <Card>
          <TableLoader label="Memuat data departemen..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="flex min-w-0 flex-col gap-1 text-destructive">
              <p className="font-semibold">Gagal memuat data departemen</p>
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
        <DepartmentTable
          departments={state.departments}
          onOpenEdit={actions.onOpenEdit}
          onToggleActive={actions.onToggleActive}
          onResetFilter={hasFilter ? actions.onResetFilter : undefined}
        />
      )}

      <DepartmentFormDialog
        open={state.formOpen}
        editing={state.editing}
        form={state.form}
        isSaving={state.isSaving}
        onFieldChange={actions.onFieldChange}
        onClose={actions.onCloseForm}
        onSubmit={actions.onSubmit}
      />
    </section>
  );
}
