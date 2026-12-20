import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import ApplicationStatusCard from '@/components/organisms/application/ApplicationActive';
import type {
  ApplicationResponse,
  CreateApplicationBody,
  UpdateApplicationBody,
} from '@/types/api/application.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { cn } from '@/utils/classname';
import { calculateEndDate } from '@/utils/date-utils';
import { formatDate } from '@/utils/string.format';
import {
  MAX_UPLOAD_FILE_SIZE,
  PDF_ALLOWED_EXTENSIONS,
  PDF_ALLOWED_MIME_TYPES,
  formatFileSize,
  validateUploadFile,
} from '@/utils/upload-error';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDashed,
  Lock,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
export interface ApplicationPrerequisitesState {
  hasInternProfile: boolean;
  needsInstitutionReselection?: boolean;
  hasSkills: boolean;
  skillsCount: number;
  canApply: boolean;
}

export interface ApplicationSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  applications: ApplicationResponse[];
  offices: OfficeResponse[];
  isOfficesPending: boolean;
  isSubmitting: boolean;
  isUploading: boolean;
  prerequisites?: ApplicationPrerequisitesState;
}

export interface ApplicationSectionService {
  onCreate: (data: CreateApplicationBody) => Promise<void>;
  onUpdateDraft: (id: string, data: UpdateApplicationBody) => Promise<void>;
  onSubmitDraft: (id: string) => Promise<void>;
  onDeleteDraft: (id: string) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
  onUploadFile: (
    file: File,
    kind?: 'cv' | 'pengantar',
  ) => Promise<{ fileId: string; fileUrl?: string } | null>;
  onPreviewFile?: (fileUrl: string) => void;
  onRetry?: () => void;
}

export interface ApplicationSectionProps {
  state: ApplicationSectionState;
  service: ApplicationSectionService;
}

const ACTIVE_STATUSES = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'RESUBMITTED'];

export function ApplicationSection({ state, service }: ApplicationSectionProps) {
  if (state.isPending) {
    return (
      <Card>
        <TableLoader label="Memuat data pengajuan..." />
      </Card>
    );
  }

  if (state.isError) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="flex min-w-0 flex-col gap-1 text-destructive">
            <p className="font-semibold">Gagal memuat data pengajuan</p>
            <p className="break-words opacity-90">{state.errorMessage}</p>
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

  const activeApp = state.applications.find((app) => ACTIVE_STATUSES.includes(app.status ?? ''));

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">Pengajuan Magang</h1>
        <p className="text-sm text-muted-foreground">
          Kelola surat pengantar dan permohonan magang Anda di PLN Persero.
        </p>
      </header>

      {state.prerequisites && !state.prerequisites.canApply && activeApp && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-500" />
            <p className="min-w-0 text-muted-foreground">
              {state.prerequisites.needsInstitutionReselection ? (
                <>
                  <strong className="text-foreground">
                    Institusi pendidikan perlu dipilih ulang:
                  </strong>{' '}
                  institusi sebelumnya sudah dihapus atau tidak tersedia. Pilih ulang SMK atau
                  Universitas di Profil Magang sebelum mengirim pengajuan.
                </>
              ) : (
                <>
                  <strong className="text-foreground">Prasyarat belum lengkap:</strong> pastikan
                  Profil Magang dan minimal 1 Keterampilan terisi sebelum mengirim pengajuan.
                </>
              )}
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="w-full shrink-0 sm:w-fit">
            <Link
              href={
                state.prerequisites.hasInternProfile
                  ? '/intern/profile/intern#skills'
                  : '/intern/profile/intern'
              }
            >
              {state.prerequisites.needsInstitutionReselection
                ? 'Pilih Ulang Institusi'
                : 'Lengkapi Sekarang'}
            </Link>
          </Button>
        </div>
      )}

      {activeApp ? (
        <ApplicationStatusCard
          app={activeApp}
          service={service}
          offices={state.offices}
          isOfficesPending={state.isOfficesPending}
          isSubmitting={state.isSubmitting}
        />
      ) : state.prerequisites && !state.prerequisites.canApply ? (
        <ApplicationLockedCard prerequisites={state.prerequisites} />
      ) : (
        <NewApplicationForm
          service={service}
          offices={state.offices}
          isOfficesPending={state.isOfficesPending}
          isSubmitting={state.isSubmitting}
          isUploading={state.isUploading}
        />
      )}
    </section>
  );
}

function ApplicationLockedCard({
  prerequisites,
}: {
  prerequisites: ApplicationPrerequisitesState;
}) {
  const targetUrl = prerequisites.hasInternProfile
    ? '/intern/profile/intern#skills'
    : '/intern/profile/intern';

  return (
    <Card className="border-amber-500/30 bg-amber-500/5">
      <CardHeader className="items-center text-center">
        <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <Lock className="size-6" />
        </div>
        <CardTitle>
          {prerequisites.needsInstitutionReselection
            ? 'Pilih Ulang Institusi Pendidikan Diperlukan'
            : 'Pengajuan Magang Masih Terkunci'}
        </CardTitle>
        <CardDescription className="max-w-lg">
          {prerequisites.needsInstitutionReselection ? (
            <>
              Institusi pendidikan yang sebelumnya terhubung pada profil Anda sudah dihapus atau
              tidak lagi tersedia. Silakan pilih ulang <strong>SMK atau Universitas</strong> dan
              lengkapi nama jurusan di <strong>Profil Magang</strong>.
            </>
          ) : (
            <>
              Sebelum membuat pengajuan magang, lengkapi terlebih dahulu{' '}
              <strong>Profil Magang</strong> dan tambahkan minimal{' '}
              <strong>1 Keterampilan (Skill)</strong>.
            </>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="mx-auto flex w-full max-w-lg flex-col gap-4">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-3.5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {prerequisites.hasInternProfile ? (
                <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
              ) : (
                <CircleDashed className="size-5 shrink-0 text-amber-500" />
              )}
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-foreground">1. Profil Magang</span>
                <span className="text-xs text-muted-foreground">
                  Institusi pendidikan, jurusan, NIM/NPM, & nomor telepon
                </span>
              </div>
            </div>
            <span
              className={cn(
                'shrink-0 text-xs font-semibold',
                prerequisites.hasInternProfile
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400',
              )}
            >
              {prerequisites.hasInternProfile
                ? 'Lengkap'
                : prerequisites.needsInstitutionReselection
                  ? 'Perlu pilih ulang'
                  : 'Belum diisi'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-3.5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {prerequisites.hasSkills ? (
                <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
              ) : (
                <CircleDashed className="size-5 shrink-0 text-amber-500" />
              )}
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-foreground">2. Keterampilan (Skill)</span>
                <span className="text-xs text-muted-foreground">
                  Minimal 1 keterampilan ditambahkan ke profil magang
                </span>
              </div>
            </div>
            <span
              className={cn(
                'shrink-0 text-xs font-semibold',
                prerequisites.hasSkills
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400',
              )}
            >
              {prerequisites.hasSkills ? `${prerequisites.skillsCount} Skill` : 'Belum ada'}
            </span>
          </div>
        </div>

        <Button
          asChild
          className="h-auto min-h-11 w-full py-2.5 whitespace-normal text-center text-xs sm:text-sm"
        >
          <Link href={targetUrl}>
            {prerequisites.needsInstitutionReselection
              ? 'Pilih Ulang Institusi Pendidikan'
              : prerequisites.hasInternProfile
                ? 'Tambah Keterampilan Sekarang'
                : 'Lengkapi Profil & Keterampilan'}
            <ArrowRight className="ml-1.5 size-4 shrink-0" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

const DURATION_OPTIONS = [
  { value: '2', label: '2 Bulan' },
  { value: '3', label: '3 Bulan' },
  { value: '4', label: '4 Bulan' },
  { value: '5', label: '5 Bulan' },
  { value: '6', label: '6 Bulan' },
  { value: '7', label: '7 Bulan' },
  { value: '8', label: '8 Bulan' },
  { value: '9', label: '9 Bulan' },
  { value: '10', label: '10 Bulan' },
  { value: '11', label: '11 Bulan' },
  { value: '12', label: '12 Bulan' },
];

function NewApplicationForm({
  service,
  offices,
  isOfficesPending,
  isSubmitting,
  isUploading,
}: {
  service: ApplicationSectionService;
  offices: OfficeResponse[];
  isOfficesPending: boolean;
  isSubmitting: boolean;
  isUploading: boolean;
}) {
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [facultyFile, setFacultyFile] = useState<File | null>(null);
  const [startDate, setStartDate] = useState('');
  const [durationMonths, setDurationMonths] = useState('2');
  const [endDate, setEndDate] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [motivation, setMotivation] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (val) {
      setEndDate(calculateEndDate(val, durationMonths));
    } else {
      setEndDate('');
    }
  };

  const handleDurationChange = (val: string) => {
    setDurationMonths(val);
    if (startDate) {
      setEndDate(calculateEndDate(startDate, val));
    }
  };

  const validateAndSelectPdf = (
    e: ChangeEvent<HTMLInputElement>,
    label: string,
    setFile: (file: File | null) => void,
  ) => {
    const selected = e.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      return;
    }

    const validationError = validateUploadFile(selected, {
      label,
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: PDF_ALLOWED_MIME_TYPES,
      allowedExts: PDF_ALLOWED_EXTENSIONS,
      invalidTypeMessage: `Format ${label} harus PDF.`,
    });

    if (validationError) {
      setLocalError(validationError);
      setFile(null);
      e.target.value = '';
      return;
    }

    setFile(selected);
    setLocalError(null);
  };

  const handleCvChange = (e: ChangeEvent<HTMLInputElement>) => {
    validateAndSelectPdf(e, 'CV', setCvFile);
  };

  const handleFacultyFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    validateAndSelectPdf(e, 'Surat Permohonan Fakultas', setFacultyFile);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);

    if (!cvFile || !facultyFile) {
      setLocalError('Curriculum Vitae (CV) dan Surat Permohonan Fakultas wajib diunggah.');
      return;
    }
    if (!officeId) {
      setLocalError('Lokasi kantor tujuan wajib dipilih.');
      return;
    }
    if (!startDate || !endDate) {
      setLocalError('Tanggal mulai dan durasi magang harus diisi.');
      return;
    }
    if (new Date(startDate) >= new Date(endDate)) {
      setLocalError('Tanggal mulai harus sebelum tanggal selesai.');
      return;
    }

    const [cvResult, facultyResult] = await Promise.allSettled([
      service.onUploadFile(cvFile, 'cv'),
      service.onUploadFile(facultyFile, 'pengantar'),
    ]);

    const uploadChecks = [
      { label: 'CV', file: cvFile, result: cvResult },
      { label: 'Surat Permohonan Fakultas', file: facultyFile, result: facultyResult },
    ] as const;

    const uploadErrors: string[] = [];
    for (const { label, file, result } of uploadChecks) {
      if (result.status === 'rejected') {
        const detail =
          result.reason instanceof Error && result.reason.message
            ? result.reason.message
            : 'kesalahan tidak diketahui';
        uploadErrors.push(
          detail.includes(label) ? detail : `Gagal mengunggah ${label} ("${file.name}"): ${detail}`,
        );
      } else if (!result.value) {
        uploadErrors.push(
          `Gagal mengunggah ${label} ("${file.name}"): respons layanan upload kosong.`,
        );
      }
    }

    const cvUpload = cvResult.status === 'fulfilled' ? cvResult.value : null;
    const facultyUpload = facultyResult.status === 'fulfilled' ? facultyResult.value : null;

    if (uploadErrors.length > 0 || !cvUpload || !facultyUpload) {
      setLocalError(uploadErrors.join(' | '));
      return;
    }

    await service.onCreate({
      requestedStartDate: new Date(startDate).toISOString(),
      requestedEndDate: new Date(endDate).toISOString(),
      motivation: motivation.trim() || undefined,
      cvFileId: cvUpload.fileId,
      facultyLetterFileId: facultyUpload.fileId,
      coverLetterFileId: facultyUpload.fileId,
      officeLocationId: officeId,
    });
  };

  const fieldClass =
    'border-input flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] md:text-sm';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Buat Pengajuan Baru</CardTitle>
        <CardDescription>
          Lengkapi detail magang dan unggah dokumen wajib (CV serta Surat Permohonan resmi
          berstempel fakultas/sekolah).{' '}
          <Link
            href="/panduan/mengajukan-magang"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
          >
            Lihat contoh CV & syarat surat berstempel
          </Link>
          .
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2 min-w-0 w-full max-w-full overflow-hidden">
              <label htmlFor="startDate" className="text-sm font-medium">
                Tanggal Mulai *
              </label>
              <Input
                id="startDate"
                type="date"
                required
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full min-w-0 max-w-full overflow-hidden"
              />
            </div>
            <div className="flex flex-col gap-2 min-w-0 w-full max-w-full">
              <label htmlFor="duration" className="text-sm font-medium">
                Durasi Magang (Minimal 2 Bulan) *
              </label>
              <Select value={durationMonths} onValueChange={handleDurationChange}>
                <SelectTrigger id="duration" className="w-full border-input border rounded-md">
                  <SelectValue placeholder="Pilih durasi magang" />
                </SelectTrigger>
                <SelectContent>
                  {DURATION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {endDate && (
                <span className="text-xs text-muted-foreground">
                  Estimasi Selesai:{' '}
                  <strong className="text-foreground">{formatDate(endDate)}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="office" className="text-sm font-medium">
              Lokasi Kantor Tujuan *
            </label>
            <Select value={officeId} onValueChange={setOfficeId} disabled={isOfficesPending}>
              <SelectTrigger id="office" className="w-full border-input border rounded-md">
                <SelectValue
                  placeholder={
                    isOfficesPending ? 'Memuat daftar kantor…' : 'Pilih kantor tujuan magang'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {offices.map((office) => (
                  <SelectItem key={office.id} value={office.id}>
                    {office.name ?? 'Kantor'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Building2 className="size-3.5" />
              Anda dapat absen di kantor cabang mana pun yang berada dalam radius geofence.
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="motivation" className="text-sm font-medium">
              Motivasi <span className="text-muted-foreground">(opsional)</span>
            </label>
            <textarea
              id="motivation"
              rows={3}
              placeholder="Ceritakan alasan dan tujuan Anda mengikuti magang…"
              className={cn(fieldClass, 'h-auto py-2')}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
            />
          </div>

          {/* Upload CV & Surat Fakultas Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">1. Curriculum Vitae (CV) *</span>
              <label
                htmlFor="cvUpload"
                className="flex cursor-pointer flex-row items-center gap-3 rounded-lg border-2 border-dashed p-3.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 sm:flex-col sm:justify-center sm:gap-2 sm:p-6 sm:text-center"
              >
                <UploadCloud className="size-6 shrink-0 text-primary" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:items-center">
                  <span className="truncate text-xs font-semibold">
                    {cvFile ? cvFile.name : 'Pilih File CV (PDF)'}
                  </span>
                  <span className="text-[11px] leading-snug text-muted-foreground">
                    {cvFile
                      ? `CV siap diunggah (${formatFileSize(cvFile.size)})`
                      : 'Format PDF, maks. 1 MB'}
                  </span>
                </div>
                <input
                  id="cvUpload"
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={handleCvChange}
                />
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Sertakan pasfoto, profil singkat, pendidikan, pengalaman, sertifikat, dan
                keterampilan sesuai{' '}
                <Link
                  href="/panduan/mengajukan-magang#ketentuan-penulisan-curriculum-vitae-cv"
                  className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  contoh CV di panduan
                </Link>
                .
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">2. Surat Permohonan Fakultas / Sekolah *</span>
              <label
                htmlFor="facultyUpload"
                className="flex cursor-pointer flex-row items-center gap-3 rounded-lg border-2 border-dashed p-3.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/40 sm:flex-col sm:justify-center sm:gap-2 sm:p-6 sm:text-center"
              >
                <UploadCloud className="size-6 shrink-0 text-primary" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:items-center">
                  <span className="truncate text-xs font-semibold">
                    {facultyFile ? facultyFile.name : 'Pilih Surat Permohonan (PDF)'}
                  </span>
                  <span className="text-[11px] leading-snug text-muted-foreground">
                    {facultyFile
                      ? `Surat siap diunggah (${formatFileSize(facultyFile.size)})`
                      : 'Format PDF, maks. 1 MB'}
                  </span>
                </div>
                <input
                  id="facultyUpload"
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={handleFacultyFileChange}
                />
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Wajib memakai kop resmi, ditandatangani pimpinan berwenang, dan{' '}
                <strong className="font-medium text-foreground">
                  dibubuhi stempel resmi fakultas atau sekolah
                </strong>
                .
              </p>
            </div>
          </div>

          {localError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              {localError}
            </div>
          )}

          <div className="flex justify-end border-t pt-4">
            <Button
              type="submit"
              className="w-full sm:w-auto"
              disabled={
                isSubmitting ||
                isUploading ||
                !cvFile ||
                !facultyFile ||
                !officeId ||
                !startDate ||
                !endDate
              }
            >
              {isUploading
                ? 'Mengunggah Dokumen…'
                : isSubmitting
                  ? 'Menyimpan…'
                  : 'Simpan Draft Pengajuan'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
