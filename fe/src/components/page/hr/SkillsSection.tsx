'use client';

import { SkillIcon } from '@/components/atoms/SkillIcon';
import { VerificationStatusBadge } from '@/components/atoms/VerificationStatusBadge';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import { MergeMasterDataDialog } from '@/components/organisms/common/MergeMasterDataDialog';
import {
  SkillFormDialog,
  type SkillFormState,
  type UploadedSkillIconResult,
} from '@/components/organisms/skill/SkillFormDialog';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { MasterDataStatusFilter } from '@/components/page/hr/UniversitiesSection';
import type { SkillResponse } from '@/types/api/internship.types';
import type { AlertContexType } from '@/types/ui';
import {
  AlertCircle,
  CheckCircle2,
  GitMerge,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';

export interface SkillsSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  skills: SkillResponse[];
  keyword: string;
  verificationFilter: MasterDataStatusFilter;
  pendingCount: number;
  isSaving: boolean;
  isDeleting: boolean;
  mergeSource: SkillResponse | null;
  mergeSearch: string;
  mergeIsSearching: boolean;
  mergeCandidates: SkillResponse[];
  mergeTargetId: string;
  isMerging: boolean;
  alert: AlertContexType;
}

export interface SkillsSectionActions {
  onKeywordChange: (keyword: string) => void;
  onVerificationFilterChange: (status: MasterDataStatusFilter) => void;
  onSearch: () => void;
  onAddSkill: (data: {
    name: string;
    category: string;
    icon?: string | null;
  }) => void | Promise<void>;
  onUpdateSkill: (
    skill: SkillResponse,
    data: { name: string; category: string; icon?: string | null },
  ) => void | Promise<void>;
  onVerifySkill: (
    skill: SkillResponse,
    data: { name: string; category: string; icon?: string | null },
  ) => void | Promise<void>;
  onOpenMerge: (skill: SkillResponse) => void;
  onCloseMerge: () => void;
  onMergeSearchChange: (value: string) => void;
  onMergeTargetChange: (targetId: string) => void;
  onConfirmMerge: () => void | Promise<void>;
  onUploadIcon: (file: File) => Promise<UploadedSkillIconResult>;
  onDiscardUploadedIcon?: (fileId: string) => void | Promise<void>;
  onDeleteSkill: (skill: SkillResponse) => void | Promise<void>;
  onRetry?: () => void;
  onResetFilter?: () => void;
}

export interface SkillsSectionProps {
  state: SkillsSectionState;
  actions: SkillsSectionActions;
}

const EMPTY_FORM: SkillFormState = { name: '', category: '', icon: '' };
const PAGE_SIZE = 18;

const FILTER_TABS: Array<{ value: MasterDataStatusFilter; label: string }> = [
  { value: '', label: 'Semua' },
  { value: 'VERIFIED', label: 'Terverifikasi' },
  { value: 'PENDING', label: 'Menunggu Verifikasi' },
];

export function SkillsSection({ state, actions }: SkillsSectionProps) {
  const [editing, setEditing] = useState<SkillResponse | 'new' | null>(null);
  const [dialogMode, setDialogMode] = useState<'admin' | 'verify'>('admin');
  const [form, setForm] = useState<SkillFormState>(EMPTY_FORM);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setDialogMode('admin');
    setEditing('new');
  };

  const openEdit = (skill: SkillResponse) => {
    setForm({
      name: skill.name ?? '',
      category: skill.category ?? '',
      icon: skill.icon ?? '',
    });
    setDialogMode('admin');
    setEditing(skill);
  };

  const openVerify = (skill: SkillResponse) => {
    setForm({
      name: skill.name ?? '',
      category: skill.category ?? '',
      icon: skill.icon ?? '',
    });
    setDialogMode('verify');
    setEditing(skill);
  };

  const closeModal = () => {
    if (state.isSaving) return;
    setEditing(null);
    setForm(EMPTY_FORM);
  };

  const handleFieldChange = (field: keyof SkillFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmitForm = async () => {
    if (!form.name.trim() || !form.category.trim()) return;
    const iconValue = form.icon.trim() || null;
    if (editing === 'new') {
      await actions.onAddSkill({
        name: form.name.trim(),
        category: form.category.trim(),
        icon: iconValue,
      });
    } else if (editing && dialogMode === 'verify') {
      await actions.onVerifySkill(editing, {
        name: form.name.trim(),
        category: form.category.trim(),
        icon: iconValue,
      });
    } else if (editing) {
      await actions.onUpdateSkill(editing, {
        name: form.name.trim(),
        category: form.category.trim(),
        icon: iconValue,
      });
    }
    setEditing(null);
    setForm(EMPTY_FORM);
  };

  const handleDelete = async (skill: SkillResponse) => {
    setDeletingId(skill.id);
    try {
      await actions.onDeleteSkill(skill);
    } finally {
      setDeletingId(null);
    }
  };

  const isInitialLoading = state.isPending && state.skills.length === 0;
  const hasFilter = Boolean(state.keyword.trim() || state.verificationFilter);

  const totalPages = Math.max(1, Math.ceil(state.skills.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedSkills = state.skills.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">Keterampilan</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Kelola katalog keterampilan serta tinjau usulan baru dari peserta magang.
        </p>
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
              onClick={() => {
                actions.onVerificationFilterChange(tab.value);
                setPage(1);
              }}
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

      <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={state.keyword}
            onChange={(e) => {
              actions.onKeywordChange(e.target.value);
              setPage(1);
            }}
            placeholder="Cari keterampilan…"
            aria-label="Cari keterampilan"
            className="h-9 pl-9 pr-10 text-base pointer-coarse:h-11 md:text-sm"
          />
          {state.isFetching ? (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          ) : state.keyword ? (
            <button
              type="button"
              onClick={() => {
                actions.onKeywordChange('');
                setPage(1);
              }}
              aria-label="Bersihkan kata kunci"
              className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-9"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
        {hasFilter && actions.onResetFilter && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              actions.onResetFilter?.();
              setPage(1);
            }}
            className="min-h-9 shrink-0 pointer-coarse:min-h-11"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset
          </Button>
        )}
        <Button
          type="button"
          onClick={openCreate}
          className="min-h-9 shrink-0 gap-1.5 pointer-coarse:min-h-11"
        >
          <Plus className="size-4" />
          <span className="sm:hidden">Tambah</span>
          <span className="hidden sm:inline">Tambah Keterampilan</span>
        </Button>
      </div>

      {isInitialLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data keterampilan..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="flex min-w-0 flex-col gap-1 text-destructive">
              <p className="font-semibold">Gagal memuat data keterampilan</p>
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
      ) : state.skills.length === 0 ? (
        <Card>
          <TableEmptyState
            icon={Sparkles}
            title={hasFilter ? 'Keterampilan tidak ditemukan' : 'Belum ada data keterampilan'}
            message={
              hasFilter
                ? 'Tidak ada keterampilan yang cocok dengan filter saat ini.'
                : 'Tambahkan daftar keterampilan untuk profil peserta magang.'
            }
            action={
              hasFilter && actions.onResetFilter ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    actions.onResetFilter?.();
                    setPage(1);
                  }}
                  className="min-h-9 pointer-coarse:min-h-11"
                >
                  Reset Filter
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="grid grid-cols-1 gap-2.5 sm:gap-4 @xl/main:grid-cols-2 @3xl/main:grid-cols-3">
            {pagedSkills.map((skill) => {
              const isPending = skill.verificationStatus === 'PENDING';
              const proposerName = skill.proposedByUser?.fullName;
              const usageCount = skill._count?.internProfileSkills ?? 0;

              return (
                <Card
                  key={skill.id}
                  className="flex flex-col gap-3 p-3 sm:p-4 transition-colors hover:bg-muted/30 @xl/main:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <SkillIcon icon={skill.icon} name={skill.name} size="md" decorative />
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-foreground break-words">
                            {skill.name ?? 'Tidak ada nama'}
                          </span>
                          <VerificationStatusBadge status={skill.verificationStatus} />
                        </div>
                        <span className="w-fit rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary break-words">
                          {skill.category ?? 'Tidak dikategorikan'}
                        </span>
                        {isPending && (proposerName || usageCount > 0) && (
                          <span className="text-xs text-muted-foreground">
                            {proposerName ? `Diusulkan: ${proposerName}` : 'Usulan peserta'}
                            {usageCount > 0 ? ` · ${usageCount} profil` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 pointer-coarse:size-11"
                        onClick={() => openEdit(skill)}
                        aria-label={`Ubah ${skill.name ?? 'keterampilan'}`}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 text-destructive hover:text-destructive pointer-coarse:size-11"
                        onClick={() =>
                          state.alert.confirm({
                            title: 'Hapus',
                            deskripsi: 'Apakah Kamu Ingin Menghapus Keterampilan Ini?',
                            icon: 'question',
                            onConfirm: () => {
                              handleDelete(skill);
                            },
                          })
                        }
                        disabled={state.isDeleting && deletingId === skill.id}
                        aria-label={`Hapus ${skill.name ?? 'keterampilan'}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>

                  {isPending && (
                    <div className="flex flex-wrap items-center gap-2 border-t pt-2.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="default"
                        onClick={() => openVerify(skill)}
                        className="min-h-8 flex-1 gap-1.5 text-xs pointer-coarse:min-h-10"
                      >
                        <CheckCircle2 className="size-3.5" />
                        <span>Verifikasi</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => actions.onOpenMerge(skill)}
                        className="min-h-8 flex-1 gap-1.5 text-xs pointer-coarse:min-h-10"
                      >
                        <GitMerge className="size-3.5" />
                        <span>Gabungkan</span>
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          <TablePagination
            page={safePage}
            totalPages={totalPages}
            description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, state.skills.length)} dari ${state.skills.length} keterampilan`}
            onPageChange={setPage}
          />
        </div>
      )}

      <SkillFormDialog
        open={Boolean(editing)}
        editing={editing}
        mode={dialogMode}
        form={form}
        isSaving={state.isSaving}
        onFieldChange={handleFieldChange}
        onUploadIcon={actions.onUploadIcon}
        onDiscardUploadedIcon={actions.onDiscardUploadedIcon}
        onClose={closeModal}
        onSubmit={handleSubmitForm}
      />

      <MergeMasterDataDialog
        open={Boolean(state.mergeSource)}
        title="Gabungkan Keterampilan ke Katalog Resmi"
        description="Pilih keterampilan terverifikasi tujuan agar profil peserta yang memilih skill ini otomatis diperbarui."
        sourceName={state.mergeSource?.name ?? ''}
        sourceUsageLabel={
          state.mergeSource?._count?.internProfileSkills
            ? `${state.mergeSource._count.internProfileSkills} profil peserta terkait`
            : undefined
        }
        searchPlaceholder="Cari nama keterampilan terverifikasi…"
        searchValue={state.mergeSearch}
        isSearching={state.mergeIsSearching}
        options={state.mergeCandidates
          .filter((item) => item.id !== state.mergeSource?.id)
          .map((item) => ({
            id: item.id,
            label: item.name ?? 'Tanpa nama',
            subLabel: item.category ?? undefined,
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
