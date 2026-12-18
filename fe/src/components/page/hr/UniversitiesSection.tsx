'use client';

import { Badge } from '@/components/atoms/badge';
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
import { MergeMasterDataDialog } from '@/components/organisms/common/MergeMasterDataDialog';
import {
  UniversityFormDialog,
  type UniversityFormField,
  type UniversityFormMode,
  type UniversityFormState,
} from '@/components/organisms/institution/UniversityFormDialog';
import { UniversityTable } from '@/components/organisms/institution/UniversityTable';
import type { EducationLevelResponse, InstitutionResponse } from '@/types/api/institution.types';
import type { AlertContexType } from '@/types/ui';
import { AlertCircle, Loader2, Plus, RotateCcw, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';

export type MasterDataStatusFilter = '' | 'VERIFIED' | 'PENDING';

export interface UniversitiesSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  universities: InstitutionResponse[];
  educationLevels: EducationLevelResponse[];
  selectedEducationLevelId: string;
  verificationFilter: MasterDataStatusFilter;
  pendingCount: number;
  keyword: string;
  page: number;
  totalPages: number;
  total: number;
  formOpen: boolean;
  formMode: UniversityFormMode;
  editing: InstitutionResponse | null;
  form: UniversityFormState;
  isSaving: boolean;
  mergeSource: InstitutionResponse | null;
  mergeSearch: string;
  mergeIsSearching: boolean;
  mergeCandidates: InstitutionResponse[];
  mergeTargetId: string;
  isMerging: boolean;
  alert: AlertContexType;
}

export interface UniversitiesSectionActions {
  onKeywordChange: (keyword: string) => void;
  onEducationLevelChange: (id: string) => void;
  onVerificationFilterChange: (status: MasterDataStatusFilter) => void;
  onSearch: () => void;
  onPageChange: (page: number) => void;
  onOpenCreate: () => void;
  onOpenVerify: (institution: InstitutionResponse) => void;
  onOpenMerge: (institution: InstitutionResponse) => void;
  onCloseMerge: () => void;
  onMergeSearchChange: (value: string) => void;
  onMergeTargetChange: (targetId: string) => void;
  onConfirmMerge: () => void | Promise<void>;
  onCloseForm: () => void;
  onFieldChange: (field: UniversityFormField, value: string) => void;
  onSubmit: () => void | Promise<void>;
  onEdit?: (institution: InstitutionResponse) => void;
  onDelete?: (institution: InstitutionResponse) => void;
  onRetry?: () => void;
}

export interface UniversitiesSectionProps {
  state: UniversitiesSectionState;
  actions: UniversitiesSectionActions;
}

const FILTER_TABS: Array<{ value: MasterDataStatusFilter; label: string }> = [
  { value: '', label: 'Semua' },
  { value: 'VERIFIED', label: 'Terverifikasi' },
  { value: 'PENDING', label: 'Menunggu Verifikasi' },
];

export function UniversitiesSection({ state, actions }: UniversitiesSectionProps) {
  const [query, setQuery] = useState(state.keyword);

  const handleSubmitSearch = (e: FormEvent) => {
    e.preventDefault();
    actions.onSearch();
  };

  const isInitialLoading = state.isPending && state.universities.length === 0;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex items-start justify-between gap-2 sm:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Universitas &amp; Perguruan Tinggi
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola master data perguruan tinggi / sekolah serta verifikasi usulan peserta magang.
          </p>
        </div>
        <Button
          onClick={actions.onOpenCreate}
          className="shrink-0 min-h-9 pointer-coarse:min-h-11 gap-1.5"
        >
          <Plus className="size-4" />
          <span className="sm:hidden">Tambah</span>
          <span className="hidden sm:inline">Tambah Universitas</span>
        </Button>
      </header>

      {/* Filter Status Kurasi */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const active = state.verificationFilter === tab.value;
          return (
            <Button
              key={tab.value || 'all'}
              type="button"
              size="sm"
              variant={active ? 'default' : 'outline'}
              onClick={() => actions.onVerificationFilterChange(tab.value)}
              className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
            >
              <span>{tab.label}</span>
              {tab.value === 'PENDING' && state.pendingCount > 0 && (
                <Badge
                  variant={active ? 'secondary' : 'outline'}
                  className="px-1.5 py-0 text-[11px] font-semibold"
                >
                  {state.pendingCount}
                </Badge>
              )}
            </Button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmitSearch}
        className="flex flex-row flex-wrap items-center gap-2 sm:gap-2.5"
      >
        <div className="relative min-w-0 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              actions.onKeywordChange(e.target.value);
            }}
            placeholder="Cari universitas, akronim, kota..."
            className="pl-9 pr-9 h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
          {state.isFetching && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          )}
        </div>
        <div className="w-36 shrink-0 sm:w-[200px]">
          <Select
            value={state.selectedEducationLevelId || '__all__'}
            onValueChange={(val) => actions.onEducationLevelChange(val === '__all__' ? '' : val)}
          >
            <SelectTrigger className="w-full h-9 pointer-coarse:h-11">
              <SelectValue placeholder="Semua Jenjang" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Semua Jenjang</SelectItem>
              {state.educationLevels.map((lvl) => (
                <SelectItem key={lvl.id} value={lvl.id}>
                  {lvl.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </form>

      {isInitialLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data universitas..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data universitas</p>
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
        <UniversityTable
          universities={state.universities}
          total={state.total}
          page={state.page}
          totalPages={state.totalPages}
          onPageChange={actions.onPageChange}
          onVerify={actions.onOpenVerify}
          onMerge={actions.onOpenMerge}
          onEdit={actions.onEdit}
          onDelete={actions.onDelete}
        />
      )}

      <UniversityFormDialog
        form={state.form}
        onFieldChange={actions.onFieldChange}
        editing={state.editing}
        mode={state.formMode}
        educationLevels={state.educationLevels}
        isSaving={state.isSaving}
        onClose={actions.onCloseForm}
        onSubmit={actions.onSubmit}
        open={state.formOpen}
      />

      <MergeMasterDataDialog
        open={Boolean(state.mergeSource)}
        title="Gabungkan Institusi ke Entri Resmi"
        description="Pilih institusi resmi terverifikasi sebagai tujuan penggabungan data profil dan jurusan peserta."
        sourceName={state.mergeSource?.name ?? ''}
        sourceUsageLabel={
          state.mergeSource?._count?.internProfiles
            ? `${state.mergeSource._count.internProfiles} profil peserta terkait`
            : undefined
        }
        searchPlaceholder="Cari nama atau akronim institusi resmi…"
        searchValue={state.mergeSearch}
        isSearching={state.mergeIsSearching}
        options={state.mergeCandidates
          .filter((item) => item.id !== state.mergeSource?.id)
          .map((item) => ({
            id: item.id,
            label: item.name ?? '-',
            subLabel: [item.shortName, item.city, item.province].filter(Boolean).join(' · '),
          }))}
        selectedTargetId={state.mergeTargetId}
        isSubmitting={state.isMerging}
        onSearchChange={actions.onMergeSearchChange}
        onSelectTarget={actions.onMergeTargetChange}
        onClose={actions.onCloseMerge}
        onConfirm={actions.onConfirmMerge}
      />
    </section>
  );
}
