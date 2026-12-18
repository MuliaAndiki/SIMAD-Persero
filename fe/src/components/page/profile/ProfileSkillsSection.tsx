import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { SkillIcon } from '@/components/atoms/SkillIcon';
import { VerificationStatusBadge } from '@/components/atoms/VerificationStatusBadge';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { ProposeSkillDialog } from '@/components/organisms/skill/ProposeSkillDialog';
import type { SkillResponse } from '@/types/api/internship.types';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Plus,
  PlusCircle,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import Link from 'next/link';
import { useState } from 'react';

export type ProficiencyValue = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

const PROFICIENCY_OPTIONS = [
  { value: 'BEGINNER', label: 'Pemula' },
  { value: 'INTERMEDIATE', label: 'Menengah' },
  { value: 'ADVANCED', label: 'Mahir' },
] as const;

const PROFICIENCY_LABEL: Record<ProficiencyValue, string> = {
  BEGINNER: 'Pemula',
  INTERMEDIATE: 'Menengah',
  ADVANCED: 'Mahir',
};

/** Satu skill yang dipilih user (belum dikirim ke server). */
export interface SelectedSkill {
  skill: SkillResponse;
  proficiency: ProficiencyValue;
}

/** Skill yang sudah tersimpan di profil intern. */
export interface SavedProfileSkillItem {
  skillId: string;
  proficiency?: string | null;
  skill?: {
    id?: string;
    name?: string | null;
    category?: string | null;
    icon?: string | null;
    verificationStatus?: string | null;
  } | null;
}

export interface ProfileSkillsSectionProps {
  embedded?: boolean;
  state: {
    search: string;
    proficiency: ProficiencyValue;
    skills: SkillResponse[];
    savedSkills?: SavedProfileSkillItem[];
    isLoading: boolean;
    isSearching?: boolean;
    isError: boolean;
    errorMessage?: string;
    addedSkillIds: Set<string>;
    removingSkillIds: Set<string>;
    isProfileLoading: boolean;
    hasProfile: boolean;
    selectedSkills: SelectedSkill[];
    isSubmitting: boolean;
    isProposingSkill?: boolean;
    router?: AppRouterInstance;
  };
  service: {
    onSearchChange: (value: string) => void;
    onProficiencyChange: (value: ProficiencyValue) => void;
    onToggleSelect: (skill: SkillResponse) => void;
    onRemoveSelected: (skillId: string) => void;
    onRemoveSkill: (skillId: string) => void;
    onSubmit: () => void;
    onProposeSkill?: (data: {
      name: string;
      category: string;
      proficiency: ProficiencyValue;
    }) => Promise<boolean>;
    onRetry?: () => void;
  };
}

function formatProficiencyLabel(proficiency?: string | null): string {
  if (!proficiency) return '';
  const upper = proficiency.toUpperCase() as ProficiencyValue;
  return PROFICIENCY_LABEL[upper] ?? proficiency;
}

/**
 * Section "Kelola Keterampilan".
 * Dapat digunakan secara standalone (`/intern/profile/skills`) maupun embedded
 * sebagai Langkah 2 di halaman terpadu `/intern/profile/intern`.
 */
export function ProfileSkillsSection({
  embedded = false,
  state,
  service,
}: ProfileSkillsSectionProps) {
  const [proposeOpen, setProposeOpen] = useState(false);

  if (state.isProfileLoading) {
    return (
      <PhantomSkeleton loading>
        <Card className="h-72" />
      </PhantomSkeleton>
    );
  }

  const isSelected = (skillId: string) =>
    state.selectedSkills.some((item) => item.skill.id === skillId);
  const savedSkills = state.savedSkills ?? [];
  const trimmedSearch = state.search.trim();
  const hasExactSkillMatch =
    !trimmedSearch ||
    state.skills.some((s) => (s.name ?? '').trim().toLowerCase() === trimmedSearch.toLowerCase()) ||
    savedSkills.some(
      (s) => (s.skill?.name ?? '').trim().toLowerCase() === trimmedSearch.toLowerCase(),
    );

  const handleConfirmProposeSkill = async (data: {
    name: string;
    category: string;
    proficiency: ProficiencyValue;
  }) => {
    if (!service.onProposeSkill) return;
    const ok = await service.onProposeSkill(data);
    if (ok) {
      setProposeOpen(false);
    }
  };

  return (
    <section id="skills" className="flex flex-col gap-6 scroll-mt-20">
      {embedded ? (
        <header className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            Langkah 2: Keterampilan (Skill)
          </h2>
          <p className="text-sm text-muted-foreground">
            Tambahkan minimal 1 keterampilan yang Anda kuasai agar menu Pengajuan Magang terbuka.
          </p>
        </header>
      ) : (
        <header className="flex flex-col gap-1">
          {state.router && (
            <div>
              <Button
                onClick={() => state.router?.back()}
                size={'sm'}
                variant={'outline'}
                className="min-h-9 pointer-coarse:min-h-11"
              >
                <ArrowLeft className="size-4" />
                Kembali
              </Button>
            </div>
          )}
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            Kelola Keterampilan
          </h1>
          <p className="text-sm text-muted-foreground">
            Pilih keterampilan yang Anda miliki, lalu simpan semuanya sekaligus.
          </p>
        </header>
      )}

      {!state.hasProfile && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-medium text-foreground">Profil magang belum disimpan</span>
            <span className="text-muted-foreground">
              {embedded ? (
                <>
                  Simpan data <strong>Profil Magang</strong> terlebih dahulu pada formulir di atas
                  sebelum menambahkan keterampilan.
                </>
              ) : (
                <>
                  Lengkapi dan simpan data <strong>Profil Magang</strong> terlebih dahulu sebelum
                  menambahkan keterampilan.{' '}
                  <Link
                    href="/intern/profile/intern"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    Buka Profil Magang
                  </Link>
                </>
              )}
            </span>
          </div>
        </div>
      )}

      {savedSkills.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Check className="size-4 text-emerald-500" />
              Keterampilan Tersimpan ({savedSkills.length})
            </CardTitle>
            <CardDescription>
              Daftar keterampilan yang saat ini tercatat pada profil magang Anda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {savedSkills.map((item) => {
                const isRemoving = state.removingSkillIds.has(item.skillId);
                const level = formatProficiencyLabel(item.proficiency);
                return (
                  <div
                    key={item.skillId}
                    className="inline-flex items-center gap-2 rounded-full border bg-muted/50 py-1 pl-2 pr-1.5 text-sm"
                  >
                    <SkillIcon icon={item.skill?.icon} size="xs" decorative />
                    <span className="min-w-0 break-words font-medium text-foreground">
                      {item.skill?.name || 'Keterampilan'}
                    </span>
                    <VerificationStatusBadge status={item.skill?.verificationStatus} />
                    {level && (
                      <Badge variant="secondary" className="text-xs">
                        {level}
                      </Badge>
                    )}
                    <button
                      type="button"
                      disabled={isRemoving}
                      aria-label={`Hapus ${item.skill?.name || 'keterampilan'}`}
                      onClick={() => service.onRemoveSkill(item.skillId)}
                      className="flex size-8 pointer-coarse:size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                    >
                      {isRemoving ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <X className="size-3.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="size-4 text-primary" />
            Cari & Tambah Keterampilan
          </CardTitle>
          <CardDescription>
            Ketik nama atau kategori keterampilan, pilih tingkat keahlian, lalu klik Simpan.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center">
            <div className="relative @2xl/main:flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={state.search}
                onChange={(e) => service.onSearchChange(e.target.value)}
                placeholder="Cari keterampilan..."
                className="pl-9 pr-9 h-9 pointer-coarse:h-11 text-base md:text-sm"
              />
              {(state.isSearching || state.isLoading) && (
                <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
              )}
            </div>
            <Select
              value={state.proficiency}
              onValueChange={(value) => service.onProficiencyChange(value as ProficiencyValue)}
            >
              <SelectTrigger className="w-full @2xl/main:w-56 h-9 pointer-coarse:h-11">
                <SelectValue placeholder="Tingkat keahlian" />
              </SelectTrigger>
              <SelectContent>
                {PROFICIENCY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {state.isLoading && state.skills.length === 0 ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/20 py-8 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              <span>Memuat daftar keterampilan...</span>
            </div>
          ) : state.isError ? (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">Gagal memuat daftar keterampilan</span>
                  <span className="break-words opacity-90">
                    {state.errorMessage ||
                      'Terjadi kesalahan saat mengambil data. Silakan coba lagi.'}
                  </span>
                </div>
              </div>
              {service.onRetry && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={service.onRetry}
                  className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Coba Lagi
                </Button>
              )}
            </div>
          ) : state.skills.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-muted/40 p-5 text-center text-sm text-muted-foreground">
              <p>
                {trimmedSearch
                  ? `Keterampilan "${trimmedSearch}" tidak ditemukan di katalog.`
                  : 'Belum ada keterampilan yang sesuai.'}
              </p>
              {service.onProposeSkill && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setProposeOpen(true)}
                  className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
                >
                  <PlusCircle className="size-4" />
                  <span>
                    {trimmedSearch.length >= 2
                      ? `Tambahkan "${trimmedSearch}" sebagai Keterampilan Baru`
                      : 'Usulkan Keterampilan Baru'}
                  </span>
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <ul className="max-h-[420px] divide-y overflow-y-auto pr-1">
                {state.skills.map((skill) => {
                  const isAdded = state.addedSkillIds.has(skill.id);
                  const selected = isSelected(skill.id);
                  const isRemoving = state.removingSkillIds.has(skill.id);
                  return (
                    <li
                      key={skill.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <SkillIcon icon={skill.icon} size="sm" decorative />
                        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="min-w-0 break-words text-sm font-medium text-foreground">
                              {skill.name || 'Tanpa nama'}
                            </span>
                            <VerificationStatusBadge status={skill.verificationStatus} />
                          </div>
                          {skill.category ? (
                            <Badge variant="secondary">{skill.category}</Badge>
                          ) : null}
                        </div>
                      </div>
                      {isAdded ? (
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="gap-1">
                            <Check className="size-3" />
                            Ditambahkan
                          </Badge>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Hapus ${skill.name || 'keterampilan'} dari profil`}
                            disabled={isRemoving}
                            onClick={() => service.onRemoveSkill(skill.id)}
                            className="size-9 pointer-coarse:size-11"
                          >
                            {isRemoving ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Trash2 className="size-4" />
                            )}
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant={selected ? 'default' : 'outline'}
                          disabled={!state.hasProfile}
                          onClick={() => service.onToggleSelect(skill)}
                          className="min-h-9 pointer-coarse:min-h-11 shrink-0"
                        >
                          {selected ? <Check className="size-4" /> : <Plus className="size-4" />}
                          {selected ? 'Dipilih' : 'Pilih'}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {service.onProposeSkill && !hasExactSkillMatch && trimmedSearch.length >= 2 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed bg-muted/25 px-3 py-2.5 text-xs">
                  <span className="text-muted-foreground">
                    Keterampilan spesifik Anda belum ada?
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setProposeOpen(true)}
                    className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs font-medium text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    <PlusCircle className="size-3.5" />
                    <span>Usulkan &ldquo;{trimmedSearch}&rdquo;</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Save className="size-4 text-primary" />
            Keterampilan Dipilih ({state.selectedSkills.length})
          </CardTitle>
          <CardDescription>Tinjau kembali pilihan Anda sebelum disimpan ke profil.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {state.selectedSkills.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-muted/40 p-4 text-center text-sm text-muted-foreground">
              Belum ada keterampilan yang dipilih.
            </p>
          ) : (
            <ul className="max-h-[420px] divide-y overflow-y-auto pr-1">
              {state.selectedSkills.map(({ skill, proficiency }) => (
                <li key={skill.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <SkillIcon icon={skill.icon} size="sm" decorative />
                    <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                      <span className="min-w-0 break-words text-sm font-medium text-foreground">
                        {skill.name || 'Tanpa nama'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {skill.category ? (
                          <Badge variant="secondary">{skill.category}</Badge>
                        ) : null}
                        <Badge>{PROFICIENCY_LABEL[proficiency]}</Badge>
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Hapus ${skill.name || 'keterampilan'}`}
                    onClick={() => service.onRemoveSelected(skill.id)}
                    className="size-9 pointer-coarse:size-11 shrink-0"
                  >
                    <X className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <Button
            type="button"
            className="w-full sm:w-auto sm:self-end min-h-9 pointer-coarse:min-h-11"
            disabled={state.selectedSkills.length === 0 || !state.hasProfile || state.isSubmitting}
            onClick={service.onSubmit}
          >
            {state.isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {state.isSubmitting
              ? 'Menyimpan…'
              : `Simpan ${state.selectedSkills.length} Keterampilan`}
          </Button>
        </CardContent>
      </Card>
      {/* Sticky quick-save bar di mobile ketika ada keterampilan dipilih */}
      {state.selectedSkills.length > 0 && state.hasProfile && (
        <div className="sticky bottom-2 z-20 flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card/95 px-3.5 py-2.5 shadow-md backdrop-blur-xs md:hidden">
          <span className="text-xs font-semibold text-foreground">
            {state.selectedSkills.length} keterampilan dipilih
          </span>
          <Button
            type="button"
            size="sm"
            disabled={state.isSubmitting}
            onClick={service.onSubmit}
            className="min-h-10 shrink-0 gap-1.5"
          >
            {state.isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            <span>{state.isSubmitting ? 'Menyimpan…' : 'Simpan'}</span>
          </Button>
        </div>
      )}
      {service.onProposeSkill && (
        <ProposeSkillDialog
          open={proposeOpen}
          initialName={trimmedSearch}
          initialProficiency={state.proficiency}
          isSubmitting={Boolean(state.isProposingSkill)}
          onClose={() => {
            if (!state.isProposingSkill) setProposeOpen(false);
          }}
          onSubmit={handleConfirmProposeSkill}
        />
      )}
    </section>
  );
}
