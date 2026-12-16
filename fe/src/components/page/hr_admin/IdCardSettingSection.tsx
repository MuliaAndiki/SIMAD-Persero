'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/atoms/alert-dialog';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/atoms/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import {
  getAspectRatioWarning,
  readImageDimensions,
} from '@/components/organisms/builder/canvas-math';
import { IdCardCanvas } from '@/components/organisms/id-card/IdCardCanvas';
import { IdCardFlipPreview } from '@/components/organisms/id-card/IdCardFlipPreview';
import type { IdCardLayoutField, IdCardSide } from '@/types/api/id-card.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { ID_CARD_ASPECT_RATIO, SAMPLE_ID_CARD_DATA } from '@/utils/id-card-layout';
import {
  IMAGE_ALLOWED_EXTENSIONS,
  IMAGE_ALLOWED_MIME_TYPES,
  MAX_UPLOAD_FILE_SIZE,
  validateUploadFile,
} from '@/utils/upload-error';
import {
  AlertTriangle,
  CheckCircle2,
  IdCard,
  LayoutTemplate,
  MapPin,
  RotateCcw,
  Save,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useState } from 'react';

export interface IdCardSettingSectionState {
  isPending: boolean;
  offices: OfficeResponse[];
  selectedOfficeId: string;
  frontTemplateUrl?: string | null;
  frontTemplateFileName?: string | null;
  hasOwnFrontTemplate?: boolean;
  isFrontTemplateInherited?: boolean;
  backTemplateUrl?: string | null;
  backTemplateFileName?: string | null;
  hasOwnBackTemplate?: boolean;
  isBackTemplateInherited?: boolean;
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
}

export interface IdCardSettingSectionService {
  onSelectOffice: (officeId: string) => void;
  onSaveTemplates: (payload: {
    officeLocationId?: string;
    frontFile?: File;
    backFile?: File;
  }) => Promise<void>;
  onResetTemplate: (side: IdCardSide) => Promise<void>;
}

export interface IdCardSettingSectionProps {
  state: IdCardSettingSectionState;
  service: IdCardSettingSectionService;
}

export function IdCardSettingSection({ state, service }: IdCardSettingSectionProps) {
  const [frontFile, setFrontFile] = useState<File | undefined>();
  const [backFile, setBackFile] = useState<File | undefined>();
  const [frontPreviewUrl, setFrontPreviewUrl] = useState<string | null>(null);
  const [backPreviewUrl, setBackPreviewUrl] = useState<string | null>(null);
  const [frontError, setFrontError] = useState<string | null>(null);
  const [backError, setBackError] = useState<string | null>(null);
  const [frontAspectWarning, setFrontAspectWarning] = useState<string | null>(null);
  const [backAspectWarning, setBackAspectWarning] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Reset staging lokal saat lokasi kantor berubah (baik dari Select maupun URL)
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional draft reset on office switch
  useEffect(() => {
    setFrontFile(undefined);
    setBackFile(undefined);
    setFrontPreviewUrl(null);
    setBackPreviewUrl(null);
    setFrontError(null);
    setBackError(null);
    setFrontAspectWarning(null);
    setBackAspectWarning(null);
  }, [state.selectedOfficeId]);

  // Dua useEffect terpisah agar mengganti satu sisi TIDAK merevoke Blob URL sisi lainnya
  useEffect(() => {
    return () => {
      if (frontPreviewUrl) URL.revokeObjectURL(frontPreviewUrl);
    };
  }, [frontPreviewUrl]);

  useEffect(() => {
    return () => {
      if (backPreviewUrl) URL.revokeObjectURL(backPreviewUrl);
    };
  }, [backPreviewUrl]);

  const handleFileChange = (side: IdCardSide) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label: side === 'front' ? 'template sisi depan ID Card' : 'template sisi belakang ID Card',
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: IMAGE_ALLOWED_MIME_TYPES,
      allowedExts: IMAGE_ALLOWED_EXTENSIONS,
      invalidTypeMessage: 'Format template harus gambar PNG, JPG, JPEG, atau WebP (maks. 1 MB).',
    });

    if (validationError) {
      if (side === 'front') setFrontError(validationError);
      else setBackError(validationError);
      return;
    }

    const preview = URL.createObjectURL(file);
    const dims = await readImageDimensions(file);
    const warning = dims
      ? getAspectRatioWarning(
          dims.width,
          dims.height,
          ID_CARD_ASPECT_RATIO,
          'CR80 Portrait (55 x 85 mm)',
        )
      : null;

    if (side === 'front') {
      setFrontError(null);
      setFrontFile(file);
      setFrontPreviewUrl(preview);
      setFrontAspectWarning(warning);
    } else {
      setBackError(null);
      setBackFile(file);
      setBackPreviewUrl(preview);
      setBackAspectWarning(warning);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!frontFile && !backFile) return;
    setIsSaving(true);
    try {
      await service.onSaveTemplates({
        officeLocationId: state.selectedOfficeId === 'ALL' ? undefined : state.selectedOfficeId,
        frontFile,
        backFile,
      });
      // Hanya bersihkan staging & preview jika simpan benar-benar sukses
      setFrontFile(undefined);
      setBackFile(undefined);
      setFrontPreviewUrl(null);
      setBackPreviewUrl(null);
      setFrontAspectWarning(null);
      setBackAspectWarning(null);
    } catch {
      // Pertahankan file terpilih agar admin dapat mencoba ulang tanpa memilih ulang
    } finally {
      setIsSaving(false);
    }
  };

  const isOfficeScope = Boolean(state.selectedOfficeId && state.selectedOfficeId !== 'ALL');
  const effectiveFrontUrl = frontPreviewUrl || state.frontTemplateUrl;
  const effectiveBackUrl = backPreviewUrl || state.backTemplateUrl;
  const builderHref = isOfficeScope
    ? `/hr_admin/id-card-setting/id-card-builder?officeId=${encodeURIComponent(state.selectedOfficeId)}`
    : '/hr_admin/id-card-setting/id-card-builder';

  const getSideBadge = (
    stagedFile: File | undefined,
    hasOwn: boolean | undefined,
    isInherited: boolean | undefined,
    effectiveUrl: string | null | undefined,
  ) => {
    if (stagedFile) return { label: 'Siap Diunggah', variant: 'default' as const, check: false };
    if (isOfficeScope) {
      if (hasOwn) return { label: 'Override Kantor', variant: 'default' as const, check: true };
      if (isInherited && effectiveUrl) {
        return { label: 'Warisan Global', variant: 'secondary' as const, check: false };
      }
      return { label: 'Default PLN', variant: 'outline' as const, check: false };
    }
    if (effectiveUrl) return { label: 'Kustom Global', variant: 'secondary' as const, check: true };
    return { label: 'Default PLN', variant: 'outline' as const, check: false };
  };

  const frontBadge = getSideBadge(
    frontFile,
    state.hasOwnFrontTemplate,
    state.isFrontTemplateInherited,
    state.frontTemplateUrl,
  );
  const backBadge = getSideBadge(
    backFile,
    state.hasOwnBackTemplate,
    state.isBackTemplateInherited,
    state.backTemplateUrl,
  );

  const isBusy = state.isPending || isSaving;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Pengaturan ID Card Peserta
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola template sisi depan dan belakang (ukuran standar kartu 55 x 85 mm) serta atur
            posisi foto profil, nama, NPM, dan logo kampus melalui ID Card Builder.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            asChild
            className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11 gap-2 shadow-xs"
          >
            <Link href={builderHref}>
              <LayoutTemplate className="size-4" />
              Buka ID Card Builder
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
        {/* Left Column: Office Selector & Front/Back Template Uploads */}
        <div className="xl:col-span-7 space-y-4 sm:space-y-6">
          {state.offices.length > 0 && (
            <Card className="gap-0 border-primary/20 bg-primary/5 py-0">
              <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                    <MapPin className="size-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">Lokasi Kantor Target</h2>
                    <p className="text-xs text-muted-foreground">
                      Atur template global untuk seluruh unit PLN atau khusus satu kantor.
                    </p>
                  </div>
                </div>
                <div className="w-full sm:w-64">
                  <Select value={state.selectedOfficeId} onValueChange={service.onSelectOffice}>
                    <SelectTrigger className="h-9 pointer-coarse:h-11 w-full bg-background">
                      <SelectValue placeholder="Pilih Kantor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Pengaturan Umum (Global)</SelectItem>
                      {state.offices.map((office) => (
                        <SelectItem key={office.id} value={office.id}>
                          {office.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <IdCard className="size-5 text-primary" />
                    Template Depan &amp; Belakang
                  </CardTitle>
                  <Badge variant="outline" className="text-xs font-mono">
                    CR80 Portrait (55 x 85 mm)
                  </Badge>
                </div>
                <CardDescription>
                  Template resmi PLN UID Aceh sudah disiapkan sebagai bawaan. Unggah gambar baru
                  (PNG, JPG, WebP maks. 1 MB) ke folder <code>id-card-templates/</code> bila ingin
                  mengganti desain latar.
                </CardDescription>
              </CardHeader>

              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Sisi Depan Upload */}
                <div className="space-y-3 rounded-xl border p-4 bg-muted/20">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">Template Depan</span>
                    <Badge variant={frontBadge.variant} className="text-[11px] gap-1">
                      {frontBadge.check && <CheckCircle2 className="size-3 text-emerald-500" />}
                      {frontBadge.label}
                    </Badge>
                  </div>

                  <label
                    htmlFor="id-card-front-upload"
                    className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background p-4 text-center cursor-pointer hover:border-primary/60 transition-colors min-h-[112px]"
                  >
                    <UploadCloud className="size-6 text-primary" />
                    <div className="text-xs">
                      <span className="font-semibold text-primary">Pilih gambar sisi depan</span>
                      <p className="text-muted-foreground mt-0.5 truncate max-w-[200px]">
                        {frontFile?.name ||
                          state.frontTemplateFileName ||
                          'PNG / JPG / WebP (maks. 1 MB)'}
                      </p>
                    </div>
                    <input
                      id="id-card-front-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleFileChange('front')(e)}
                      disabled={isBusy}
                      className="sr-only"
                    />
                  </label>

                  {frontError && <p className="text-xs text-destructive">{frontError}</p>}
                  {frontAspectWarning && (
                    <div className="flex items-start gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-200">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                      <span>{frontAspectWarning}</span>
                    </div>
                  )}

                  {frontFile ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => {
                        setFrontFile(undefined);
                        setFrontPreviewUrl(null);
                        setFrontAspectWarning(null);
                      }}
                      className="w-full min-h-9 pointer-coarse:min-h-11 text-xs gap-1.5 text-destructive hover:bg-destructive/10"
                    >
                      <RotateCcw className="size-3.5" />
                      Batalkan Pilihan
                    </Button>
                  ) : (
                    state.hasOwnFrontTemplate && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            className="w-full min-h-9 pointer-coarse:min-h-11 text-xs gap-1.5 text-muted-foreground"
                          >
                            <RotateCcw className="size-3.5" />
                            {isOfficeScope ? 'Ikuti Template Global' : 'Reset ke Default Depan'}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Reset Template Sisi Depan?</AlertDialogTitle>
                            <AlertDialogDescription>
                              {isOfficeScope
                                ? 'Override sisi depan untuk kantor ini akan dihapus dan kembali mewarisi template global.'
                                : 'Template sisi depan global akan dikembalikan ke gambar bawaan PT PLN (Persero).'}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Batal</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => void service.onResetTemplate('front')}
                            >
                              Ya, Reset
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )
                  )}
                </div>

                {/* Sisi Belakang Upload */}
                <div className="space-y-3 rounded-xl border p-4 bg-muted/20">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">Template Belakang</span>
                    <Badge variant={backBadge.variant} className="text-[11px] gap-1">
                      {backBadge.check && <CheckCircle2 className="size-3 text-emerald-500" />}
                      {backBadge.label}
                    </Badge>
                  </div>

                  <label
                    htmlFor="id-card-back-upload"
                    className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background p-4 text-center cursor-pointer hover:border-primary/60 transition-colors min-h-[112px]"
                  >
                    <UploadCloud className="size-6 text-primary" />
                    <div className="text-xs">
                      <span className="font-semibold text-primary">Pilih gambar sisi belakang</span>
                      <p className="text-muted-foreground mt-0.5 truncate max-w-[200px]">
                        {backFile?.name ||
                          state.backTemplateFileName ||
                          'PNG / JPG / WebP (maks. 1 MB)'}
                      </p>
                    </div>
                    <input
                      id="id-card-back-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleFileChange('back')(e)}
                      disabled={isBusy}
                      className="sr-only"
                    />
                  </label>

                  {backError && <p className="text-xs text-destructive">{backError}</p>}
                  {backAspectWarning && (
                    <div className="flex items-start gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-200">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                      <span>{backAspectWarning}</span>
                    </div>
                  )}

                  {backFile ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => {
                        setBackFile(undefined);
                        setBackPreviewUrl(null);
                        setBackAspectWarning(null);
                      }}
                      className="w-full min-h-9 pointer-coarse:min-h-11 text-xs gap-1.5 text-destructive hover:bg-destructive/10"
                    >
                      <RotateCcw className="size-3.5" />
                      Batalkan Pilihan
                    </Button>
                  ) : (
                    state.hasOwnBackTemplate && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            className="w-full min-h-9 pointer-coarse:min-h-11 text-xs gap-1.5 text-muted-foreground"
                          >
                            <RotateCcw className="size-3.5" />
                            {isOfficeScope ? 'Ikuti Template Global' : 'Reset ke Default Belakang'}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Reset Template Sisi Belakang?</AlertDialogTitle>
                            <AlertDialogDescription>
                              {isOfficeScope
                                ? 'Override sisi belakang untuk kantor ini akan dihapus dan kembali mewarisi template global.'
                                : 'Template sisi belakang global akan dikembalikan ke gambar bawaan PT PLN (Persero).'}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Batal</AlertDialogCancel>
                            <AlertDialogAction onClick={() => void service.onResetTemplate('back')}>
                              Ya, Reset
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )
                  )}
                </div>
              </CardContent>

              <CardFooter className="border-t pt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {frontFile || backFile
                    ? 'Klik Simpan Template untuk mengunggah file terpilih ke R2.'
                    : 'Pilih file baru untuk mengganti template, atau buka Builder untuk mengatur posisi elemen.'}
                </p>
                <Button
                  type="submit"
                  disabled={(!frontFile && !backFile) || isBusy}
                  className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11 gap-2"
                >
                  <Save className="size-4" />
                  {isSaving ? 'Menyimpan...' : 'Simpan Template'}
                </Button>
              </CardFooter>
            </Card>
          </form>
        </div>

        {/* Right Column: Live Side-by-Side Preview */}
        <div className="xl:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pratinjau Aktif (Depan &amp; Belakang)</CardTitle>
              <CardDescription>
                Tampilan ini mencerminkan hasil cetak PDF peserta berdasarkan profil mereka.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Mobile (<sm): 1 kartu terpusat dengan switch Depan <-> Belakang */}
              <div className="sm:hidden">
                <IdCardFlipPreview
                  frontTemplateUrl={effectiveFrontUrl}
                  backTemplateUrl={effectiveBackUrl}
                  frontLayout={state.frontLayout}
                  backLayout={state.backLayout}
                  data={SAMPLE_ID_CARD_DATA}
                  maxWidthClassName="max-w-[240px]"
                />
              </div>

              {/* Tablet & Desktop (sm+): 2 sisi berdampingan */}
              <div className="hidden sm:grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Depan
                  </p>
                  <IdCardCanvas
                    side="front"
                    templateUrl={effectiveFrontUrl}
                    fields={state.frontLayout}
                    data={SAMPLE_ID_CARD_DATA}
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Belakang
                  </p>
                  <IdCardCanvas
                    side="back"
                    templateUrl={effectiveBackUrl}
                    fields={state.backLayout}
                    data={SAMPLE_ID_CARD_DATA}
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="border-t pt-4">
              <Button
                asChild
                variant="outline"
                className="w-full min-h-10 pointer-coarse:min-h-11 gap-2"
              >
                <Link href={builderHref}>
                  <LayoutTemplate className="size-4" />
                  Sesuaikan Posisi Foto, Nama, NPM &amp; Logo di Builder
                </Link>
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </section>
  );
}
