import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import InternProfileForm from '@/components/organisms/form/InternForm';
import {
  UniversityFormDialog,
  type UniversityFormField,
  type UniversityFormState,
} from '@/components/organisms/institution/UniversityFormDialog';
import {
  ProfileSkillsSection,
  type ProfileSkillsSectionProps,
} from '@/components/page/profile/ProfileSkillsSection';
import type { EducationLevelResponse, InstitutionResponse } from '@/types/api/institution.types';
import type { PickMergeInternship } from '@/types/api/internship.types';
import { AlertCircle, ArrowRight, CheckCircle2, CircleDashed, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import type { FormEvent } from 'react';

export interface InternProfileSectionProps {
  state: {
    isPending: boolean;
    isError: boolean;
    errorMessage?: string;
    institutions: InstitutionResponse[];
    selectedInstitution?: InstitutionResponse | null;
    institutionSearch: string;
    isSearchingInstitutions: boolean;
    educationLevels: EducationLevelResponse[];
    proposeOpen: boolean;
    proposeForm: UniversityFormState;
    isProposingInstitution: boolean;
    isSubmitting: boolean;
    formApplication: PickMergeInternship;
    setFormApplication: React.Dispatch<React.SetStateAction<PickMergeInternship>>;
    institutionId: string;
    setInstitutionId: React.Dispatch<React.SetStateAction<string>>;
    hasInternProfile: boolean;
    needsInstitutionReselection: boolean;
    hasSkills: boolean;
    skillsCount: number;
    skillsState: ProfileSkillsSectionProps['state'];
  };
  service: {
    handleSubmit: (e: FormEvent<HTMLFormElement>) => void;
    onInstitutionSearchChange: (keyword: string) => void;
    onOpenProposeInstitution: (prefillName: string) => void;
    onCloseProposeInstitution: () => void;
    onProposeFieldChange: (field: UniversityFormField, value: string) => void;
    onSubmitProposeInstitution: () => void | Promise<void>;
    onRetry?: () => void;
    skillsService: ProfileSkillsSectionProps['service'];
  };
}

export function InternProfileSection({ state, service }: InternProfileSectionProps) {
  if (state.isPending) {
    return (
      <PhantomSkeleton loading>
        <Card className="h-72" />
      </PhantomSkeleton>
    );
  }

  if (state.isError) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium text-foreground">Gagal memuat data institusi</span>
            <span className="break-words text-muted-foreground">
              {state.errorMessage || 'Terjadi kesalahan saat mengambil data. Silakan coba lagi.'}
            </span>
          </div>
        </div>
        {service.onRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={service.onRetry}
            className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        )}
      </div>
    );
  }

  const completedCount = (state.hasInternProfile ? 1 : 0) + (state.hasSkills ? 1 : 0);
  const canApply = state.hasInternProfile && state.hasSkills;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">
          Profil Magang & Keterampilan
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Lengkapi data institusi pendidikan serta minimal 1 keterampilan Anda untuk membuka menu
          Pengajuan Magang.
        </p>
      </header>

      {state.needsInstitutionReselection && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm sm:p-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold text-foreground">
                Institusi Pendidikan Anda Perlu Dipilih Ulang
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Institusi pendidikan yang sebelumnya terhubung pada profil Anda sudah dihapus atau
                tidak lagi tersedia di daftar resmi SIMAD (SMK / Universitas). Data akun dan
                keterampilan Anda tetap tersimpan — silakan pilih ulang{' '}
                <strong className="text-foreground">Institusi Pendidikan</strong> dan lengkapi nama
                jurusan di Langkah 1 lalu simpan perubahan.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Kartu Progres Prasyarat Pengajuan (2 Langkah) */}
      <Card
        className={`gap-0 py-0 ${
          canApply ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-amber-500/40 bg-amber-500/5'
        }`}
      >
        <CardContent className="flex flex-col gap-3 p-3.5 sm:p-5">
          <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Prasyarat Pengajuan Magang
                </span>
                <Badge
                  variant={canApply ? 'default' : 'secondary'}
                  className={
                    canApply
                      ? 'bg-emerald-700 text-white'
                      : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                  }
                >
                  {completedCount}/2 Lengkap
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {canApply
                  ? 'Kedua prasyarat telah terpenuhi. Menu Pengajuan Magang kini terbuka!'
                  : 'Menu Pengajuan akan otomatis terbuka setelah kedua langkah berikut terisi.'}
              </p>
            </div>

            {canApply && (
              <Button
                asChild
                size="sm"
                className="w-full min-h-9 pointer-coarse:min-h-11 shrink-0 sm:w-fit"
              >
                <Link href="/intern/application">
                  Buka Pengajuan Magang
                  <ArrowRight className="ml-1.5 size-4" />
                </Link>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div className="flex items-start gap-2 rounded-lg border bg-background/80 p-2.5 sm:items-center sm:gap-3 sm:p-3">
              {state.hasInternProfile ? (
                <CheckCircle2 className="mt-0.5 size-4 sm:mt-0 sm:size-5 shrink-0 text-emerald-500" />
              ) : (
                <CircleDashed className="mt-0.5 size-4 sm:mt-0 sm:size-5 shrink-0 text-amber-500" />
              )}
              <div className="flex min-w-0 flex-col">
                <span className="text-xs sm:text-sm font-medium text-foreground">
                  1. Profil Magang
                </span>
                <span className="text-[11px] sm:text-xs text-muted-foreground">
                  {state.hasInternProfile
                    ? 'Data lengkap'
                    : state.needsInstitutionReselection
                      ? 'Perlu pilih ulang institusi'
                      : 'Wajib diisi'}
                </span>
              </div>
            </div>

            <a
              href="#skills"
              className="flex items-start gap-2 rounded-lg border bg-background/80 p-2.5 transition-colors hover:bg-accent/50 sm:items-center sm:gap-3 sm:p-3"
            >
              {state.hasSkills ? (
                <CheckCircle2 className="mt-0.5 size-4 sm:mt-0 sm:size-5 shrink-0 text-emerald-500" />
              ) : (
                <CircleDashed className="mt-0.5 size-4 sm:mt-0 sm:size-5 shrink-0 text-amber-500" />
              )}
              <div className="flex min-w-0 flex-col">
                <span className="text-xs sm:text-sm font-medium text-foreground">
                  2. Keterampilan
                </span>
                <span className="text-[11px] sm:text-xs text-muted-foreground">
                  {state.hasSkills ? `${state.skillsCount} skill tersimpan` : 'Min. 1 skill'}
                </span>
              </div>
            </a>
          </div>
        </CardContent>
      </Card>

      {/* Langkah 1: Form Profil Magang */}
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-bold text-foreground">Langkah 1: Data Profil Magang</h2>
        <InternProfileForm
          institutions={state.institutions}
          selectedInstitution={state.institutionId ? state.selectedInstitution : null}
          institutionSearch={state.institutionSearch}
          onInstitutionSearchChange={service.onInstitutionSearchChange}
          isSearchingInstitutions={state.isSearchingInstitutions}
          onProposeInstitution={service.onOpenProposeInstitution}
          isPending={state.isSubmitting}
          handleSubmit={service.handleSubmit}
          formApplication={state.formApplication}
          setFormApplication={state.setFormApplication}
          institutionId={state.institutionId}
          setInstitutionId={state.setInstitutionId}
          needsInstitutionReselection={state.needsInstitutionReselection}
        />
      </div>

      {/* Langkah 2: Kelola Keterampilan langsung di halaman yang sama */}
      <ProfileSkillsSection embedded state={state.skillsState} service={service.skillsService} />

      <UniversityFormDialog
        open={state.proposeOpen}
        editing={null}
        mode="propose"
        form={state.proposeForm}
        educationLevels={state.educationLevels}
        isSaving={state.isProposingInstitution}
        onFieldChange={service.onProposeFieldChange}
        onClose={service.onCloseProposeInstitution}
        onSubmit={service.onSubmitProposeInstitution}
      />
    </section>
  );
}
