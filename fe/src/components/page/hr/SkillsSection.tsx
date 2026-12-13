'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { TableLoader } from '@/components/atoms/loading';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import { FormDialogShell } from '@/components/wrapper/FormDialogShell';
import type { SkillResponse } from '@/types/api/internship.types';
import type { AlertContexType } from '@/types/ui';
import {
  AlertCircle,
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
  isSaving: boolean;
  isDeleting: boolean;
  alert: AlertContexType;
}

export interface SkillsSectionActions {
  onKeywordChange: (keyword: string) => void;
  onSearch: () => void;
  onAddSkill: (data: {
    name: string;
    category: string;
  }) => void | Promise<void>;
  onUpdateSkill: (
    skill: SkillResponse,
    data: { name: string; category: string },
  ) => void | Promise<void>;
  onDeleteSkill: (skill: SkillResponse) => void | Promise<void>;
  onRetry?: () => void;
  onResetFilter?: () => void;
}

export interface SkillsSectionProps {
  state: SkillsSectionState;
  actions: SkillsSectionActions;
}

interface SkillFormState {
  name: string;
  category: string;
}

const EMPTY_FORM: SkillFormState = { name: '', category: '' };
const PAGE_SIZE = 18;

export function SkillsSection({ state, actions }: SkillsSectionProps) {
  const [editing, setEditing] = useState<SkillResponse | 'new' | null>(null);
  const [form, setForm] = useState<SkillFormState>(EMPTY_FORM);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditing('new');
  };

  const openEdit = (skill: SkillResponse) => {
    setForm({
      name: skill.name ?? '',
      category: skill.category ?? '',
    });
    setEditing(skill);
  };

  const closeModal = () => {
    if (state.isSaving) return;
    setEditing(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmitForm = async () => {
    if (!form.name.trim() || !form.category.trim()) return;
    if (editing === 'new') {
      await actions.onAddSkill({
        name: form.name.trim(),
        category: form.category.trim(),
      });
    } else if (editing) {
      await actions.onUpdateSkill(editing, {
        name: form.name.trim(),
        category: form.category.trim(),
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
  const hasFilter = Boolean(state.keyword.trim());

  const totalPages = Math.max(1, Math.ceil(state.skills.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedSkills = state.skills.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">Keterampilan</h1>
        <p className="text-sm text-muted-foreground">
          Kelola daftar keterampilan dan kategori untuk peserta magang.
        </p>
      </header>

      <div className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center">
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
        <div className="flex flex-wrap items-center gap-2">
          {hasFilter && actions.onResetFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                actions.onResetFilter?.();
                setPage(1);
              }}
              className="min-h-9 w-full @xl/main:w-auto pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset Filter
            </Button>
          )}
          <Button
            type="button"
            onClick={openCreate}
            className="min-h-9 w-full gap-1.5 @2xl/main:w-auto pointer-coarse:min-h-11"
          >
            <Plus className="size-4" />
            Tambah Keterampilan
          </Button>
        </div>
      </div>

      {isInitialLoading ? (
        <Card>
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
                ? 'Tidak ada keterampilan yang cocok dengan kata kunci saat ini.'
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
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-2 @3xl/main:grid-cols-3">
            {pagedSkills.map((skill) => (
              <Card
                key={skill.id}
                className="flex flex-col gap-2 p-4 transition-colors hover:bg-muted/30 @xl/main:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="font-semibold text-foreground break-words">
                      {skill.name ?? 'Tidak ada nama'}
                    </span>
                    <span className="w-fit rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary break-words">
                      {skill.category ?? 'Tidak dikategorikan'}
                    </span>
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
              </Card>
            ))}
          </div>

          <TablePagination
            page={safePage}
            totalPages={totalPages}
            description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, state.skills.length)} dari ${state.skills.length} keterampilan`}
            onPageChange={setPage}
          />
        </div>
      )}

      <FormDialogShell
        open={Boolean(editing)}
        title={editing === 'new' ? 'Tambah Keterampilan' : 'Ubah Keterampilan'}
        description="Masukkan nama keterampilan beserta kategorinya."
        isEdit={editing !== 'new' && editing !== null}
        isSaving={state.isSaving}
        canSubmit={Boolean(form.name.trim() && form.category.trim())}
        onClose={closeModal}
        onSubmit={handleSubmitForm}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="skill-name">Nama *</Label>
          <Input
            id="skill-name"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="Contoh: JavaScript"
            className="h-9 text-base pointer-coarse:h-11 md:text-sm"
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="skill-category">Kategori *</Label>
          <Input
            id="skill-category"
            value={form.category}
            onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            placeholder="Contoh: Programming"
            className="h-9 text-base pointer-coarse:h-11 md:text-sm"
            required
          />
        </div>
      </FormDialogShell>
    </section>
  );
}
