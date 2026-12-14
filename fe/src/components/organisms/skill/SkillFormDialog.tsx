'use client';

import { SkillIcon } from '@/components/atoms/SkillIcon';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { FormDialogShell } from '@/components/wrapper/FormDialogShell';
import type { SkillResponse } from '@/types/api/internship.types';
import { SKILL_ICON_RAW_MAX_BYTES } from '@/utils/image-compress';
import {
  IMAGE_ALLOWED_EXTENSIONS,
  IMAGE_ALLOWED_MIME_TYPES,
  formatFileSize,
  getErrorMessage,
  validateUploadFile,
} from '@/utils/upload-error';
import { ImagePlus, Loader2 } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';

export interface SkillFormState {
  name: string;
  category: string;
  icon: string;
}

export interface UploadedSkillIconResult {
  fileId: string;
  url: string;
  originalSize: number;
  compressedSize: number;
  isWebp: boolean;
}

export interface SkillFormDialogProps {
  open: boolean;
  editing: SkillResponse | 'new' | null;
  form: SkillFormState;
  isSaving: boolean;
  onFieldChange: (field: keyof SkillFormState, value: string) => void;
  onUploadIcon: (file: File) => Promise<UploadedSkillIconResult>;
  onDiscardUploadedIcon?: (fileId: string) => void | Promise<void>;
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
}

/**
 * Dialog tambah & ubah keterampilan lengkap dengan unggah foto icon
 * yang langsung dikompresi ke `.webp` persis pola `UniversityFormDialog`.
 */
export function SkillFormDialog({
  open,
  editing,
  form,
  isSaving,
  onFieldChange,
  onUploadIcon,
  onDiscardUploadedIcon,
  onClose,
  onSubmit,
}: SkillFormDialogProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [compressionSummary, setCompressionSummary] = useState<string | null>(null);
  const sessionUploadsRef = useRef<Map<string, string>>(new Map());

  const discardSessionUploadByUrl = (url: string) => {
    const fileId = sessionUploadsRef.current.get(url);
    if (!fileId) return;
    sessionUploadsRef.current.delete(url);
    void onDiscardUploadedIcon?.(fileId);
  };

  const discardAllSessionUploads = () => {
    if (sessionUploadsRef.current.size === 0) return;
    const ids = Array.from(sessionUploadsRef.current.values());
    sessionUploadsRef.current.clear();
    for (const fileId of ids) {
      void onDiscardUploadedIcon?.(fileId);
    }
  };

  useEffect(() => {
    if (!open) {
      setUploadError(null);
      setCompressionSummary(null);
      sessionUploadsRef.current.clear();
    }
  }, [open]);

  const handleIconChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label: 'icon keterampilan',
      maxSizeBytes: SKILL_ICON_RAW_MAX_BYTES,
      allowedMimes: IMAGE_ALLOWED_MIME_TYPES,
      allowedExts: IMAGE_ALLOWED_EXTENSIONS,
      invalidTypeMessage: 'Format icon harus PNG, JPG, JPEG, atau WebP.',
    });
    if (validationError) {
      setUploadError(validationError);
      e.target.value = '';
      return;
    }

    const previousUrl = form.icon;

    try {
      setUploadError(null);
      setIsUploading(true);
      const uploaded = await onUploadIcon(file);

      if (previousUrl && previousUrl !== uploaded.url) {
        discardSessionUploadByUrl(previousUrl);
      }
      if (uploaded.fileId) {
        sessionUploadsRef.current.set(uploaded.url, uploaded.fileId);
      }

      onFieldChange('icon', uploaded.url);
      setCompressionSummary(
        `Terkompresi ke ${uploaded.isWebp ? '.webp' : 'gambar'}: ${formatFileSize(uploaded.compressedSize)} (awal ${formatFileSize(uploaded.originalSize)})`,
      );
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Gagal mengunggah icon keterampilan.'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveIcon = () => {
    setUploadError(null);
    setCompressionSummary(null);
    if (form.icon) {
      discardSessionUploadByUrl(form.icon);
    }
    onFieldChange('icon', '');
  };

  const handleCancelClose = () => {
    if (isSaving || isUploading) return;
    discardAllSessionUploads();
    onClose();
  };

  const handleSaveSubmit = async () => {
    sessionUploadsRef.current.clear();
    await onSubmit();
  };

  return (
    <FormDialogShell
      open={open}
      title={editing === 'new' ? 'Tambah Keterampilan' : 'Ubah Keterampilan'}
      description="Masukkan nama, kategori, dan foto icon keterampilan."
      isEdit={editing !== 'new' && editing !== null}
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
                  className="min-h-9 pointer-coarse:min-h-11 text-xs text-destructive hover:bg-destructive/10"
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
