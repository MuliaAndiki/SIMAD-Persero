'use client';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { FormDialogShell } from '@/components/wrapper/FormDialogShell';
import { useApi } from '@/hooks/useService/useApi';
import type { EducationLevelResponse, InstitutionResponse } from '@/types/api/institution.types';
import {
  IMAGE_ALLOWED_EXTENSIONS,
  IMAGE_ALLOWED_MIME_TYPES,
  MAX_UPLOAD_FILE_SIZE,
  createUploadFormData,
  getErrorMessage,
  validateUploadFile,
} from '@/utils/upload-error';
import { GraduationCap, ImagePlus, Loader2 } from 'lucide-react';
import { type ChangeEvent, useState } from 'react';

export interface UniversityFormState {
  name: string;
  shortName: string;
  educationLevelId: string;
  province: string;
  city: string;
  logo: string;
}

export type UniversityFormField = keyof UniversityFormState;

export interface UniversityFormDialogProps {
  open: boolean;
  editing: InstitutionResponse | null;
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
  form,
  educationLevels,
  isSaving,
  onFieldChange,
  onClose,
  onSubmit,
}: UniversityFormDialogProps) {
  const api = useApi();
  const uploadFileMutation = api.file.mutate.upload();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label: 'logo universitas',
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: IMAGE_ALLOWED_MIME_TYPES,
      allowedExts: IMAGE_ALLOWED_EXTENSIONS,
      invalidTypeMessage: 'Format logo harus PNG, JPG, JPEG, atau WebP.',
    });
    if (validationError) {
      setUploadError(validationError);
      e.target.value = '';
      return;
    }

    try {
      setUploadError(null);
      setIsUploading(true);
      const formData = createUploadFormData(file, 'univImage');
      const res = await uploadFileMutation.mutateAsync(formData);
      const url = res.data?.url;
      if (!url) {
        throw new Error('Respons server tidak menyertakan URL logo.');
      }
      onFieldChange('logo', url);
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Gagal mengunggah logo universitas.'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveLogo = () => {
    setUploadError(null);
    onFieldChange('logo', '');
  };

  return (
    <FormDialogShell
      open={open}
      title={editing ? 'Edit Universitas / Institusi' : 'Tambah Universitas / Institusi'}
      description="Lengkapi informasi institusi pendidikan untuk pendaftaran peserta magang."
      isEdit={Boolean(editing)}
      isSaving={isSaving}
      canSubmit={Boolean(form.name.trim()) && !isUploading}
      onClose={onClose}
      onSubmit={onSubmit}
      maxWidthClass="sm:max-w-lg"
    >
      {/* Logo Field */}
      <div className="flex flex-col gap-1.5">
        <div className="text-xs font-medium text-muted-foreground">Logo Universitas</div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30">
            {form.logo ? (
              <img src={form.logo} alt="Logo preview" className="size-full object-contain p-1" />
            ) : (
              <GraduationCap className="size-6 text-muted-foreground/50" />
            )}
            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <Loader2 className="size-5 animate-spin text-white" />
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="min-h-9 pointer-coarse:min-h-11 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground">
                <ImagePlus className="size-3.5" />
                <span>{form.logo ? 'Ganti Logo' : 'Upload Logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoChange}
                  className="hidden"
                  disabled={isUploading}
                />
              </label>
              {form.logo && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-9 pointer-coarse:min-h-11 text-xs text-destructive hover:bg-destructive/10"
                  onClick={handleRemoveLogo}
                >
                  Hapus
                </Button>
              )}
            </div>
            <span className="text-[11px] text-muted-foreground">PNG, JPG, WebP maks. 1 MB</span>
            {uploadError && <span className="text-[11px] text-destructive">{uploadError}</span>}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="text-xs font-medium text-muted-foreground">
          Nama Universitas / Perguruan Tinggi <span className="text-destructive">*</span>
        </div>
        <Input
          value={form.name}
          onChange={(e) => onFieldChange('name', e.target.value)}
          placeholder="Contoh: Universitas Gadjah Mada"
          className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <div className="text-xs font-medium text-muted-foreground">Singkatan / Akronim</div>
          <Input
            value={form.shortName}
            onChange={(e) => onFieldChange('shortName', e.target.value)}
            placeholder="Contoh: UGM"
            className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="text-xs font-medium text-muted-foreground">Tingkat Pendidikan</div>
          <Select
            value={form.educationLevelId || '__none__'}
            onValueChange={(val) =>
              onFieldChange('educationLevelId', val === '__none__' ? '' : val)
            }
          >
            <SelectTrigger className="w-full h-9 pointer-coarse:h-11">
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
          <div className="text-xs font-medium text-muted-foreground">Provinsi</div>
          <Input
            value={form.province}
            onChange={(e) => onFieldChange('province', e.target.value)}
            placeholder="D.I. Yogyakarta"
            className="h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="text-xs font-medium text-muted-foreground">Kota / Kabupaten</div>
          <Input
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
