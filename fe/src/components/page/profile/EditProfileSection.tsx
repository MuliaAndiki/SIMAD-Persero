'use client';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/atoms/avatar';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import type { ProfileResponse } from '@/types/api/user.types';
import { profileBasePath } from '@/utils/profile-path';
import { getInitials } from '@/utils/string.format';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  IdCard,
  Loader2,
  RotateCcw,
  Save,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ProfilePhotoModals, useProfilePhotoUpload } from './ProfilePhotoControl';

/** State yang disuplai container — section murni presentasi. */
export interface EditProfileSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  profile: ProfileResponse | null;
  isUpdating: boolean;
  isUploadingPhoto?: boolean;
  backHref?: string;
  backLabel?: string;
  fromIdCard?: boolean;
}

/** Aksi dari container (mutation) — section hanya memanggil. */
export interface EditProfileSectionService {
  onUpdateProfile: (data: { fullName: string }) => void | Promise<void>;
  onUploadPhoto?: (file: File) => Promise<boolean>;
  onRetry?: () => void;
}

export interface EditProfileSectionProps {
  state: EditProfileSectionState;
  service: EditProfileSectionService;
}

export function EditProfileSection({ state, service }: EditProfileSectionProps) {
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
            <span className="font-medium text-foreground">Gagal memuat profil</span>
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

  const profile = state.profile;
  if (!profile) return null;

  const defaultBackPath = profileBasePath(profile.role);
  const resolvedBackPath = state.backHref || defaultBackPath;
  const resolvedBackLabel = state.backLabel || 'Kembali ke Profil';

  return (
    <section className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 min-h-9 w-fit pointer-coarse:min-h-11"
        >
          <Link href={resolvedBackPath}>
            <ArrowLeft className="size-4" />
            {resolvedBackLabel}
          </Link>
        </Button>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">Ubah Profil</h1>
        <p className="text-sm text-muted-foreground">
          Perbarui foto profil dan nama lengkap yang terhubung dengan akun Anda.
        </p>
      </header>

      {service.onUploadPhoto && (
        <EditProfilePhotoCard
          profile={profile}
          isUploading={Boolean(state.isUploadingPhoto)}
          fromIdCard={Boolean(state.fromIdCard)}
          onUploadPhoto={service.onUploadPhoto}
        />
      )}

      <EditProfileForm
        profile={profile}
        isUpdating={state.isUpdating}
        backHref={resolvedBackPath}
        onUpdateProfile={service.onUpdateProfile}
      />
    </section>
  );
}

function EditProfilePhotoCard({
  profile,
  isUploading,
  fromIdCard,
  onUploadPhoto,
}: {
  profile: ProfileResponse;
  isUploading: boolean;
  fromIdCard: boolean;
  onUploadPhoto: (file: File) => Promise<boolean>;
}) {
  const {
    fileInputRef,
    localError,
    viewPhotoOpen,
    setViewPhotoOpen,
    photoToCrop,
    cropModalOpen,
    setCropModalOpen,
    justUploaded,
    clearCropPreview,
    handleFileChange,
    handleCropComplete,
  } = useProfilePhotoUpload({ onUploadPhoto });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Camera className="size-4 text-primary" />
          Foto Profil
        </CardTitle>
        <CardDescription>
          Foto ini digunakan pada akun SIMAD dan kartu identitas ID Card peserta magang.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            {profile.profilePhoto ? (
              <button
                type="button"
                onClick={() => setViewPhotoOpen(true)}
                aria-label="Lihat foto profil"
                className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <Avatar className="size-20 text-xl font-semibold ring-2 ring-border hover:ring-primary/50 transition-all">
                  <AvatarImage
                    key={profile.profilePhoto}
                    src={profile.profilePhoto}
                    alt={profile.fullName}
                  />
                  <AvatarFallback>{getInitials(profile.fullName) || '?'}</AvatarFallback>
                </Avatar>
              </button>
            ) : (
              <Avatar className="size-20 shrink-0 text-xl font-semibold ring-2 ring-border">
                <AvatarFallback>{getInitials(profile.fullName) || '?'}</AvatarFallback>
              </Avatar>
            )}

            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-foreground">
                {profile.profilePhoto ? 'Foto profil terpasang' : 'Foto profil belum diunggah'}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Format JPG, PNG, atau WebP maksimal 1 MB (otomatis disesuaikan ke 1:1 dan dikompres
                ke .webp).
              </p>
            </div>
          </div>

          <div className="w-full sm:w-auto shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={handleFileChange}
            />
            <Button
              type="button"
              variant={profile.profilePhoto ? 'outline' : 'default'}
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11 gap-2 cursor-pointer"
            >
              {isUploading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Camera className="size-4" />
              )}
              <span>
                {isUploading
                  ? 'Mengunggah...'
                  : profile.profilePhoto
                    ? 'Ganti Foto'
                    : 'Unggah Foto Profil'}
              </span>
            </Button>
          </div>
        </div>

        {localError && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs sm:text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{localError}</span>
          </div>
        )}

        {(justUploaded || (fromIdCard && profile.profilePhoto)) && !localError && (
          <div className="flex flex-col gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span>
                {justUploaded
                  ? 'Foto profil berhasil diunggah dan tersimpan.'
                  : 'Foto profil sudah tersedia untuk pencetakan ID Card.'}
              </span>
            </div>
            {fromIdCard && (
              <Button
                asChild
                size="sm"
                className="min-h-9 pointer-coarse:min-h-11 gap-1.5 shrink-0"
              >
                <Link href="/intern/id-card">
                  <IdCard className="size-4" />
                  <span>Lanjut ke ID Card</span>
                </Link>
              </Button>
            )}
          </div>
        )}

        <ProfilePhotoModals
          profilePhoto={profile.profilePhoto}
          fullName={profile.fullName}
          viewPhotoOpen={viewPhotoOpen}
          onViewPhotoOpenChange={setViewPhotoOpen}
          cropModalOpen={cropModalOpen}
          onCropModalOpenChange={setCropModalOpen}
          photoToCrop={photoToCrop}
          clearCropPreview={clearCropPreview}
          onCropComplete={handleCropComplete}
          isUploading={isUploading}
        />
      </CardContent>
    </Card>
  );
}

/** Form edit nama lengkap. */
function EditProfileForm({
  profile,
  isUpdating,
  backHref,
  onUpdateProfile,
}: {
  profile: ProfileResponse;
  isUpdating: boolean;
  backHref: string;
  onUpdateProfile: (data: { fullName: string }) => void | Promise<void>;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile.fullName);
  }, [profile.fullName]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);

    const name = fullName.trim();
    if (!name) {
      setLocalError('Nama lengkap wajib diisi.');
      return;
    }

    onUpdateProfile({ fullName: name });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRound className="size-4 text-primary" />
          Informasi Pribadi
        </CardTitle>
        <CardDescription>
          Perbarui nama lengkap akun Anda; alamat surel tetap dikelola oleh sistem.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="fullName" className="text-sm font-medium">
              Nama Lengkap
            </label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama lengkap Anda"
              className="h-9 text-base pointer-coarse:h-11 md:text-sm"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="text-sm font-medium">
              Surel
            </label>
            <Input
              id="email"
              value={profile.email}
              disabled
              readOnly
              className="h-9 text-base pointer-coarse:h-11 md:text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Surel tidak dapat diubah dari halaman ini.
            </p>
          </div>

          {localError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              {localError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 border-t pt-4 sm:flex-row sm:justify-end">
            <Button
              asChild
              type="button"
              variant="outline"
              className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
            >
              <Link href={backHref}>Batal</Link>
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
              className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11 cursor-pointer"
            >
              {isUpdating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {isUpdating ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
