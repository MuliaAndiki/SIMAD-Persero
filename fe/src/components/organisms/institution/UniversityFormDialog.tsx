'use client';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { FormDialogShell } from '@/components/wrapper/FormDialogShell';
import { useFormImageUpload } from '@/hooks/useFormImageUpload';
import { useApi } from '@/hooks/useService/useApi';
import type { EducationLevelResponse, InstitutionResponse } from '@/types/api/institution.types';
import {
  SKILL_ICON_MAX_DIMENSION,
  SKILL_ICON_TARGET_BYTES,
  compressImageFileToWebp,
  resolveSkillIconPreviewSrc,
} from '@/utils/image-compress';
import { MAX_UPLOAD_FILE_SIZE, createUploadFormData, formatFileSize } from '@/utils/upload-error';
import { GraduationCap, ImagePlus, Loader2 } from 'lucide-react';
import { useCallback, useState } from 'react';

export interface UniversityFormState {
  name: string;
  shortName: string;
  educationLevelId: string;
  province: string;
  city: string;
  logo: string;
}

export type UniversityFormField = keyof UniversityFormState;

export type UniversityFormMode = 'admin' | 'propose' | 'verify';

export interface UniversityFormDialogProps {
  open: boolean;
  editing: InstitutionResponse | null;
  mode?: UniversityFormMode;
  form: UniversityFormState;
  educationLevels: EducationLevelResponse[];
  isSaving: boolean;
  onFieldChange: (field: UniversityFormField, value: string) => void;
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
}

export function UniversityFormDialog({
  open,
  editing,
  mode = 'admin',
  form,
  educationLevels,
  isSaving,
  onFieldChange,
  onClose,
  onSubmit,
}: UniversityFormDialogProps) {
  const api = useApi();
  const uploadFileMutation = api.file.mutate.upload({ silentToast: true });
  const deleteFileMutation = api.file.mutate.delete();
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null);

  const handleUploadLogo = useCallback(
    async (file: File) => {
      const compressed = await compressImageFileToWebp(file, {
        maxDimension: SKILL_ICON_MAX_DIMENSION,
        targetMaxBytes: SKILL_ICON_TARGET_BYTES,
      });

      if (compressed.compressedSize > MAX_UPLOAD_FILE_SIZE) {
        throw new Error(
          `Ukuran logo hasil kompresi (${formatFileSize(compressed.compressedSize)}) masih melebihi batas 1 MB.`,
        );
      }

      const formData = createUploadFormData(compressed.file, 'univImage');
      const res = await uploadFileMutation.mutateAsync(formData);
      const url = res.data?.url;
      if (!url) {
        throw new Error('Respons server tidak menyertakan URL logo.');
      }

      return {
        fileId: res.data?.id ?? '',
        url,
        originalSize: compressed.originalSize,
        compressedSize: compressed.compressedSize,
        isWebp: compressed.isWebp,
      };
    },
    [uploadFileMutation],
  );

  const handleDiscardUploadedLogo = useCallback(
    (fileId: string) => {
      if (!fileId) return;
      void deleteFileMutation.mutateAsync({ fileId }).catch(() => {});
    },
    [deleteFileMutation],
  );

  const {
    isUploading,
    uploadError,
    compressionSummary,
    handleFileChange: handleLogoChange,
    handleRemoveImage: handleRemoveLogo,
    handleCancelClose,
    handleSaveSubmit,
  } = useFormImageUpload({
    open,
    label: 'logo universitas',
    maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
    invalidTypeMessage: 'Format logo harus PNG, JPG, JPEG, atau WebP.',
    defaultErrorMessage: 'Gagal mengunggah logo universitas.',
    currentUrl: form.logo,
    isSaving,
    onChangeUrl: (url) => {
      setFailedLogoSrc(null);
      onFieldChange('logo', url);
    },
    onUpload: handleUploadLogo,
    onDiscardUploadedFile: handleDiscardUploadedLogo,
    onClose,
    onSubmit,
  });

  const resolvedLogoSrc = resolveSkillIconPreviewSrc(form.logo);
  const canRenderLogo = Boolean(resolvedLogoSrc) && failedLogoSrc !== resolvedLogoSrc;

  const isProposeMode = mode === 'propose';
  const isVerifyMode = mode === 'verify';
  const title = isProposeMode
    ? 'Daftarkan Institusi Baru'
    : isVerifyMode
      ? 'Verifikasi Usulan Institusi'
      : editing
        ? 'Edit Universitas / Institusi'
        : 'Tambah Universitas / Institusi';
  const description = isProposeMode
    ? 'Lengkapi nama & jenjang institusi asal Anda. Data langsung dapat digunakan untuk melengkapi profil sementara menunggu verifikasi HR Admin.'
    : isVerifyMode
      ? 'Tinjau, rapikan nama atau lokasi, lalu lengkapi logo resmi sebelum menyetujui institusi ke katalog publik.'
      : 'Lengkapi informasi institusi pendidikan untuk pendaftaran peserta magang.';
  const submitLabel = isProposeMode
    ? 'Daftarkan & Gunakan'
    : isVerifyMode
      ? 'Verifikasi & Setujui'
      : undefined;
  const canSubmit = isProposeMode
    ? Boolean(form.name.trim().length >= 3 && form.educationLevelId) && !isUploading
    : Boolean(form.name.trim()) && !isUploading;

  return (
    <FormDialogShell
      open={open}
      title={title}
      description={description}
      isEdit={Boolean(editing) && !isProposeMode && !isVerifyMode}
      isSaving={isSaving}
      canSubmit={canSubmit}
      submitLabel={submitLabel}
      onClose={handleCancelClose}
      onSubmit={handleSaveSubmit}
      maxWidthClass="sm:max-w-lg"
    >
      {/* Logo Field */}
      <div className="flex flex-col gap-1.5">
        <div className="text-xs font-medium text-muted-foreground">
          Logo Universitas / Sekolah {isProposeMode ? '(opsional)' : ''}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30">
            {canRenderLogo ? (
              <img
                src={resolvedLogoSrc}
                alt="Logo preview"
                onError={() => setFailedLogoSrc(resolvedLogoSrc)}
                className="size-full object-contain p-1"
              />
            ) : (
              <GraduationCap className="size-6 text-muted-foreground/50" />
            )}
            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                <Loader2 className="size-5 animate-spin text-white" />
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="university-logo-input"
                className={`min-h-9 pointer-coarse:min-h-11 inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${
                  isUploading || isSaving
                    ? 'cursor-not-allowed opacity-60'
                    : 'cursor-pointer hover:bg-accent hover:text-accent-foreground'
                }`}
              >
                <ImagePlus className="size-3.5" aria-hidden="true" />
                <span>{form.logo ? 'Ganti Logo' : 'Upload Logo'}</span>
                <input
                  id="university-logo-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoChange}
                  className="sr-only"
                  disabled={isUploading || isSaving}
                />
              </label>
              {form.logo && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isUploading || isSaving}
                  className="min-h-9 pointer-coarse:min-h-11 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
                  onClick={handleRemoveLogo}
                >
                  Hapus
                </Button>
              )}
            </div>
            <span className="text-[11px] text-muted-foreground">
              PNG, JPG, WebP maks. 1 MB (langsung dikompres ke .webp)
            </span>
            {compressionSummary && (
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {compressionSummary}
              </span>
            )}
            {uploadError && <span className="text-[11px] text-destructive">{uploadError}</span>}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="university-name" className="text-xs font-medium text-muted-foreground">
          Nama Universitas / Perguruan Tinggi <span className="text-destructive">*</span>
        </Label>
        <Input
          id="university-name"
          autoFocus
          value={form.name}
          onChange={(e) => onFieldChange('name', e.target.value)}
          placeholder="Contoh: Universitas Gadjah Mada"
          className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor="university-short-name"
            className="text-xs font-medium text-muted-foreground"
          >
            Singkatan / Akronim
          </Label>
          <Input
            id="university-short-name"
            value={form.shortName}
            onChange={(e) => onFieldChange('shortName', e.target.value)}
            placeholder="Contoh: UGM"
            className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor="university-education-level"
            className="text-xs font-medium text-muted-foreground"
          >
            Tingkat Pendidikan {isProposeMode ? <span className="text-destructive">*</span> : null}
          </Label>
          <Select
            value={form.educationLevelId || '__none__'}
            onValueChange={(val) =>
              onFieldChange('educationLevelId', val === '__none__' ? '' : val)
            }
          >
            <SelectTrigger
              id="university-education-level"
              className="w-full h-9 pointer-coarse:h-11"
            >
              <SelectValue placeholder="Pilih Jenjang" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Belum ditentukan</SelectItem>
              {educationLevels.map((lvl) => (
                <SelectItem key={lvl.id} value={lvl.id}>
                  {lvl.name} ({lvl.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label
            htmlFor="university-province"
            className="text-xs font-medium text-muted-foreground"
          >
            Provinsi
          </Label>
          <Input
            id="university-province"
            value={form.province}
            onChange={(e) => onFieldChange('province', e.target.value)}
            placeholder="D.I. Yogyakarta"
            className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="university-city" className="text-xs font-medium text-muted-foreground">
            Kota / Kabupaten
          </Label>
          <Input
            id="university-city"
            value={form.city}
            onChange={(e) => onFieldChange('city', e.target.value)}
            placeholder="Sleman"
            className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
        </div>
      </div>
    </FormDialogShell>
  );
}
