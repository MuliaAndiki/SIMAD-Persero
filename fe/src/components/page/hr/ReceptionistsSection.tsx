'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  ReceptionistFormDialog,
  type ReceptionistFormType,
} from '@/components/organisms/receptionist/ReceptionistFormDialog';
import { ReceptionistTable } from '@/components/organisms/receptionist/ReceptionistTable';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import type { OfficeResponse } from '@/types/api/office.types';
import type { ReceptionistResponse } from '@/types/api/receptionist.types';
import type { AlertContexType } from '@/types/ui';
import { AlertCircle, Loader2, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';

export interface ReceptionistsSectionProps {
  state: {
    isPending: boolean;
    isFetching?: boolean;
    isError?: boolean;
    errorMessage?: string;
    receptionists: ReceptionistResponse[];
    offices: OfficeResponse[];
    selectedOfficeId?: string;
    page?: number;
    totalPages?: number;
    total?: number;
    keyword: string;
    formOpen: boolean;
    isSaving: boolean;
    editingData: ReceptionistResponse | null;
    formData: ReceptionistFormType;
    alert: AlertContexType;
    setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
    showPassword: boolean;
  };
  actions: {
    onKeywordChange: (val: string) => void;
    onSelectOffice?: (id: string) => void;
    onResetFilter?: () => void;
    onRetry?: () => void;
    onPageChange?: (page: number) => void;
    onOpenCreate: () => void;
    onOpenEdit: (id: string) => void;
    onCloseForm: () => void;
    onChangeForm: (data: Partial<ReceptionistFormType>) => void;
    onSubmitForm: () => void | Promise<void>;
    onDelete: (id: string) => void | Promise<void>;
  };
}

export function ReceptionistsSection({ state, actions }: ReceptionistsSectionProps) {
  const [query, setQuery] = useState(state.keyword);

  const isInitialLoading = state.isPending && state.receptionists.length === 0;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex items-start justify-between gap-2 sm:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Resepsionis</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola akun petugas resepsionis di masing-masing kantor.
          </p>
        </div>
        <Button onClick={actions.onOpenCreate} className="shrink-0 min-h-9 pointer-coarse:min-h-11">
          <span className="sm:hidden">Tambah</span>
          <span className="hidden sm:inline">Tambah Resepsionis</span>
        </Button>
      </header>

      {/* Bar Pencarian dan Filter Kantor */}
      <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-2.5">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              actions.onKeywordChange(e.target.value);
            }}
            placeholder="Cari nama / email resepsionis..."
            className="pl-9 pr-9 h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
          {state.isFetching && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          )}
        </div>

        {/* Filter Kantor */}
        <div className="w-36 shrink-0 sm:w-[220px]">
          <Select
            value={state.selectedOfficeId || '__all__'}
            onValueChange={(val) => actions.onSelectOffice?.(val === '__all__' ? '' : val)}
          >
            <SelectTrigger className="w-full h-9 pointer-coarse:h-11">
              <SelectValue placeholder="Semua Kantor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Semua Kantor</SelectItem>
              {state.offices.map((office) => (
                <SelectItem key={office.id} value={office.id}>
                  {office.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {(state.selectedOfficeId || query) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery('');
              actions.onKeywordChange('');
              actions.onResetFilter?.();
            }}
            className="h-9 shrink-0 pointer-coarse:h-11 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset
          </Button>
        )}
      </div>

      {isInitialLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data resepsionis..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data resepsionis</p>
              <p className="break-words opacity-90">{state.errorMessage}</p>
            </div>
          </div>
          {actions.onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onRetry}
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      ) : (
        <ReceptionistTable
          receptionists={state.receptionists}
          offices={state.offices}
          page={state.page}
          totalPages={state.totalPages}
          total={state.total}
          onPageChange={actions.onPageChange}
          onEdit={actions.onOpenEdit}
          onDelete={actions.onDelete}
          alert={state.alert}
        />
      )}

      <ReceptionistFormDialog
        open={state.formOpen}
        setShowPassword={state.setShowPassword}
        showPassword={state.showPassword}
        isEditing={Boolean(state.editingData)}
        onClose={actions.onCloseForm}
        offices={state.offices}
        formData={state.formData}
        onChange={actions.onChangeForm}
        onSubmit={actions.onSubmitForm}
        isPending={state.isSaving}
      />
    </section>
  );
}
