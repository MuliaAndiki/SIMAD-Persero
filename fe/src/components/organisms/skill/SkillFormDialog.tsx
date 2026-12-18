'use client';

import { SkillIcon } from '@/components/atoms/SkillIcon';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { FormDialogShell } from '@/components/wrapper/FormDialogShell';
import { type UploadedSessionImageResult, useFormImageUpload } from '@/hooks/useFormImageUpload';
import type { SkillResponse } from '@/types/api/internship.types';
import { SKILL_ICON_RAW_MAX_BYTES } from '@/utils/image-compress';
import { ImagePlus, Loader2 } from 'lucide-react';

export interface SkillFormState {
  name: string;
  category: string;
  icon: string;
}

export type UploadedSkillIconResult = UploadedSessionImageResult;

export interface SkillFormDialogProps {
  open: boolean;
  editing: SkillResponse | 'new' | null;
  mode?: 'admin' | 'verify';
  form: SkillFormState;
  isSaving: boolean;
  onFieldChange: (field: keyof SkillFormState, value: string) => void;
  onUploadIcon: (file: File) => Promise<UploadedSkillIconResult>;
  onDiscardUploadedIcon?: (fileId: string) => void | Promise<void>;
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
}

/**
 * Dialog tambah, ubah, dan verifikasi keterampilan lengkap dengan unggah foto icon
 * yang langsung dikompresi ke `.webp` persis pola `UniversityFormDialog`.
 */
export function SkillFormDialog({
  open,
  editing,
  mode = 'admin',
  form,
  isSaving,
  onFieldChange,
  onUploadIcon,
  onDiscardUploadedIcon,
  onClose,
  onSubmit,
}: SkillFormDialogProps) {
  const {
    isUploading,
    uploadError,
    compressionSummary,
    handleFileChange: handleIconChange,
    handleRemoveImage: handleRemoveIcon,
    handleCancelClose,
    handleSaveSubmit,
  } = useFormImageUpload({
    open,
    label: 'icon keterampilan',
    maxSizeBytes: SKILL_ICON_RAW_MAX_BYTES,
    invalidTypeMessage: 'Format icon harus PNG, JPG, JPEG, atau WebP.',
    defaultErrorMessage: 'Gagal mengunggah icon keterampilan.',
    currentUrl: form.icon,
    isSaving,
    onChangeUrl: (url) => onFieldChange('icon', url),
    onUpload: onUploadIcon,
    onDiscardUploadedFile: onDiscardUploadedIcon,
    onClose,
    onSubmit,
  });

  const isVerifyMode = mode === 'verify';

  return (
    <FormDialogShell
      open={open}
      title={
        isVerifyMode
          ? 'Verifikasi Usulan Keterampilan'
          : editing === 'new'
            ? 'Tambah Keterampilan'
            : 'Ubah Keterampilan'
      }
      description={
        isVerifyMode
          ? 'Periksa penamaan, kategori, dan lengkapi icon sebelum menerbitkan keterampilan ini ke katalog resmi.'
          : 'Masukkan nama, kategori, dan foto icon keterampilan.'
      }
      isEdit={editing !== 'new' && editing !== null && !isVerifyMode}
      submitLabel={isVerifyMode ? 'Verifikasi & Setujui' : undefined}
      isSaving={isSaving}
      canSubmit={Boolean(form.name.trim() && form.category.trim()) && !isUploading}
      onClose={handleCancelClose}
      onSubmit={handleSaveSubmit}
    >
      {/* Icon Upload Field (mengikuti pola Logo Universitas + kompresi .webp) */}
      <div className="flex flex-col gap-1.5">
        <div className="text-xs font-medium text-muted-foreground">Icon Keterampilan</div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex size-14 shrink-0 items-center justify-center">
            <SkillIcon
              icon={form.icon}
              name={form.name}
              size="lg"
              decorative={!form.icon}
              className="bg-muted/30"
            />
            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45">
                <Loader2 className="size-5 animate-spin text-white" />
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="skill-icon-input"
                className={`min-h-9 pointer-coarse:min-h-11 inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${
                  isUploading || isSaving
                    ? 'cursor-not-allowed opacity-60'
                    : 'cursor-pointer hover:bg-accent hover:text-accent-foreground'
                }`}
              >
                <ImagePlus className="size-3.5" aria-hidden="true" />
                <span>{form.icon ? 'Ganti Icon' : 'Upload Icon'}</span>
                <input
                  id="skill-icon-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleIconChange}
                  className="sr-only"
                  disabled={isUploading || isSaving}
                />
              </label>

              {form.icon && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isUploading || isSaving}
                  className="min-h-9 pointer-coarse:min-h-11 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
                  onClick={handleRemoveIcon}
                >
                  Hapus
                </Button>
              )}
            </div>

            <span className="text-[11px] text-muted-foreground">
              PNG, JPG, WebP maks. 5 MB (langsung dikompres ke .webp)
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

      <div className="flex flex-col gap-2">
        <Label htmlFor="skill-name">Nama *</Label>
        <Input
          id="skill-name"
          autoFocus
          value={form.name}
          onChange={(e) => onFieldChange('name', e.target.value)}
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
          onChange={(e) => onFieldChange('category', e.target.value)}
          placeholder="Contoh: Programming"
          className="h-9 text-base pointer-coarse:h-11 md:text-sm"
          required
        />
      </div>
    </FormDialogShell>
  );
}
