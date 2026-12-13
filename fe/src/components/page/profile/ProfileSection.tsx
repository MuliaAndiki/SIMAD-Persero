import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/atoms/avatar';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/atoms/dialog';
import type { MyInternProfileResponse } from '@/types/api/internship.types';
import type { ProfileResponse } from '@/types/api/user.types';
import type { AlertContexType } from '@/types/ui';
import {
  AlertCircle,
  Camera,
  GraduationCap,
  KeyRound,
  Loader2,
  Mail,
  PenLine,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';

import { ActiveSessionsCard } from '@/components/organisms/profile/ActiveSessionsCard';
import { AppSettingsCard } from '@/components/organisms/profile/AppSettingsCard';
import { ChangeEmailModal } from '@/components/organisms/profile/ChangeEmailModal';
import { DASHBOARD_ROLE_LABELS } from '@/configs/app.config';
import type { AuthSession } from '@/types/api/auth.types';
import { profileBasePath } from '@/utils/profile-path';
import { getInitials } from '@/utils/string.format';
import {
  MAX_UPLOAD_FILE_SIZE,
  PHOTO_ALLOWED_EXTENSIONS,
  PHOTO_ALLOWED_MIME_TYPES,
  formatFileSize,
  validateUploadFile,
} from '@/utils/upload-error';
import { PhotoCropper } from './PhotoCropper';

/** State yang disuplai container — section murni presentasi. */
export interface ProfileSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  profile: ProfileResponse | null;
  internProfile: MyInternProfileResponse | null;
  isUploading: boolean;
  alert: AlertContexType;
  // Active Sessions & Change Email state
  sessions?: AuthSession[];
  isSessionsPending?: boolean;
  isRevokingSession?: boolean;
  changeEmailModalOpen?: boolean;
  isChangingEmail?: boolean;
}

/** Aksi dari container (mutation) — section hanya memanggil. */
export interface ProfileSectionService {
  onUploadPhoto: (file: File) => Promise<boolean>;
  onLogout: () => void;
  // Active Sessions & Change Email actions
  onOpenChangeEmail?: () => void;
  onCloseChangeEmail?: () => void;
  onChangeEmailSubmit?: (data: {
    newEmail: string;
    password: string;
  }) => Promise<boolean | undefined>;
  onVerifyTokenSubmit?: (token: string) => Promise<boolean | undefined>;
  onRevokeSession?: (sessionId: string) => void;
  onLogoutAll?: () => void;
}

export interface ProfileSectionProps {
  state: ProfileSectionState;
  service: ProfileSectionService;
}

export function ProfileSection({ state, service }: ProfileSectionProps) {
  if (state.isPending) {
    return (
      <PhantomSkeleton loading>
        <div className="flex flex-col gap-6">
          <Card className="h-40" />
          <Card className="h-64" />
        </div>
      </PhantomSkeleton>
    );
  }

  if (state.isError) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">Gagal memuat profil</span>
          <span className="text-muted-foreground">
            {state.errorMessage || 'Terjadi kesalahan saat mengambil data. Silakan coba lagi.'}
          </span>
        </div>
      </div>
    );
  }

  const profile = state.profile;
  if (!profile) return null;

  const roleUpper = profile.role?.toUpperCase();
  const isIntern = roleUpper === 'INTERN';
  const basePath = profileBasePath(profile.role);

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-foreground">Profil</h1>
        <p className="text-sm text-muted-foreground">
          Lihat informasi akun Anda dan kelola data profil.
        </p>
      </header>

      <ProfileIdentityCard
        profile={profile}
        internProfile={state.internProfile}
        isUploading={state.isUploading}
        onUploadPhoto={service.onUploadPhoto}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="size-4 text-primary" />
            Detail Profil
          </CardTitle>
          <CardDescription>Informasi akun yang terdaftar pada sistem.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-4">
              <dt className="text-xs text-muted-foreground">Nama Lengkap</dt>
              <dd className="text-sm font-medium">{profile.fullName}</dd>
            </div>
            <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-4">
              <dt className="text-xs text-muted-foreground">Surel</dt>
              <dd className="flex items-center gap-1.5 text-sm font-medium">
                <Mail className="size-3.5 shrink-0 text-primary" />
                {profile.email}
              </dd>
            </div>
            <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-4">
              <dt className="text-xs text-muted-foreground">Nomor Telepon</dt>
              <dd className="flex items-center gap-1.5 text-sm font-medium">
                <Phone className="size-3.5 shrink-0 text-primary" />
                {profile.phone || '-'}
              </dd>
            </div>
            <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-4">
              <dt className="text-xs text-muted-foreground">Peran</dt>
              <dd className="text-sm font-medium">
                {DASHBOARD_ROLE_LABELS[
                  profile.role?.toUpperCase() as keyof typeof DASHBOARD_ROLE_LABELS
                ] ??
                  profile.role ??
                  '-'}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <AppSettingsCard />

      <div className="flex flex-wrap gap-3">
        {isIntern && (
          <>
            <Button asChild>
              <Link href={`${basePath}/intern`}>
                <GraduationCap className="size-4" />
                Profil Magang
              </Link>
            </Button>
            <Button asChild>
              <Link href={`${basePath}/skills`}>Kelola Keterampilan</Link>
            </Button>
          </>
        )}
        <Button asChild variant="outline">
          <Link href={`${basePath}/sessions`}>
            <ShieldCheck className="size-4 text-primary" />
            Keamanan & Sesi
          </Link>
        </Button>
        <Button type="button" variant="outline" onClick={service.onOpenChangeEmail}>
          <Mail className="size-4" />
          Ubah Surel
        </Button>
        {(roleUpper === 'INTERN' || roleUpper === 'HR_ADMIN' || roleUpper === 'SUPERVISOR') && (
          <Button asChild>
            <Link href={`${basePath}/edit`}>
              <PenLine className="size-4" />
              Ubah Profil
            </Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href={`${basePath}/password`}>
            <KeyRound className="size-4" />
            Ganti Kata Sandi
          </Link>
        </Button>
        <Button
          variant="destructive"
          onClick={() =>
            state.alert.confirm({
              title: 'Keluar ?',
              deskripsi: 'Apakah Anda Ingin Keluar',
              icon: 'question',
              onConfirm: () => {
                service.onLogout();
              },
            })
          }
          disabled={state.isPending}
        >
          {state.isPending ? 'Memuat...' : 'Keluar'}
        </Button>
      </div>

      {/* Modal Change Email */}
      {service.onChangeEmailSubmit && service.onVerifyTokenSubmit && (
        <ChangeEmailModal
          open={Boolean(state.changeEmailModalOpen)}
          isPending={Boolean(state.isChangingEmail)}
          onClose={() => service.onCloseChangeEmail?.()}
          onChangeEmailSubmit={service.onChangeEmailSubmit}
          onVerifyTokenSubmit={service.onVerifyTokenSubmit}
        />
      )}
    </section>
  );
}

/** Kartu identitas: foto profil + informasi dasar. */
function ProfileIdentityCard({
  profile,
  internProfile,
  isUploading,
  onUploadPhoto,
}: {
  profile: ProfileResponse;
  internProfile: MyInternProfileResponse | null;
  isUploading: boolean;
  onUploadPhoto: (file: File) => Promise<boolean>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [viewPhotoOpen, setViewPhotoOpen] = useState(false);
  const [photoToCrop, setPhotoToCrop] = useState<string | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const service = { onUploadPhoto };

  const clearCropPreview = () => {
    setPhotoToCrop((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label: 'foto profil',
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: PHOTO_ALLOWED_MIME_TYPES,
      allowedExts: PHOTO_ALLOWED_EXTENSIONS,
      invalidTypeMessage: 'Format foto harus JPG, JPEG, PNG, atau WebP.',
    });
    if (validationError) {
      setLocalError(validationError);
      e.target.value = '';
      return;
    }

    setLocalError(null);
    clearCropPreview();
    setPhotoToCrop(URL.createObjectURL(file));
    setCropModalOpen(true);
    e.target.value = '';
  };

  const handleCropComplete = async (croppedBlob: Blob) => {
    const mimeType = croppedBlob.type || 'image/webp';
    const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
    const newFile = new File([croppedBlob], `profile-photo.${ext}`, { type: mimeType });

    if (newFile.size > MAX_UPLOAD_FILE_SIZE) {
      setLocalError(
        `Ukuran foto hasil kompresi (${formatFileSize(newFile.size)}) melebihi batas maksimal 1 MB.`,
      );
      return;
    }

    const uploaded = await service.onUploadPhoto(newFile);
    if (uploaded !== false) {
      setCropModalOpen(false);
      clearCropPreview();
    }
  };

  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <Avatar
          className="size-24 text-2xl font-semibold cursor-pointer hover:opacity-80 transition-opacity ring-2 ring-transparent hover:ring-[#00A2E9]/50"
          onClick={() => {
            if (profile.profilePhoto) setViewPhotoOpen(true);
          }}
        >
          {profile.profilePhoto ? (
            <AvatarImage
              key={profile.profilePhoto}
              src={profile.profilePhoto}
              alt={profile.fullName}
            />
          ) : null}
          <AvatarFallback>{getInitials(profile.fullName) || '?'}</AvatarFallback>
        </Avatar>

        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-foreground">{profile.fullName}</h2>
            {internProfile ? (
              <>
                {internProfile.studentNumber ? (
                  <Badge variant="secondary">{internProfile.studentNumber}</Badge>
                ) : null}
                {internProfile.institution?.shortName ? (
                  <Badge variant="secondary">{internProfile.institution.shortName}</Badge>
                ) : null}
                {internProfile.major?.name ? (
                  <Badge variant="secondary">{internProfile.major.name}</Badge>
                ) : null}
              </>
            ) : (
              <Badge variant="secondary">
                {DASHBOARD_ROLE_LABELS[
                  profile.role?.toUpperCase() as keyof typeof DASHBOARD_ROLE_LABELS
                ] ??
                  profile.role ??
                  '-'}
              </Badge>
            )}
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Mail className="size-3.5 shrink-0" />
            {profile.email}
          </p>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="size-3.5 shrink-0" />
            {profile.phone || '-'}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Camera className="size-4" />
            )}
            {isUploading ? 'Mengunggah…' : 'Ganti Foto'}
          </Button>
          <span className="text-[11px] text-muted-foreground">
            JPG, PNG, WebP maks. 1 MB (dikompres ke .webp)
          </span>
          {localError && <p className="text-sm text-destructive">{localError}</p>}
        </div>
      </CardContent>

      <Dialog open={viewPhotoOpen} onOpenChange={setViewPhotoOpen}>
        <DialogContent className="sm:max-w-md flex flex-col items-center justify-center p-6 bg-transparent border-none shadow-none [&>button]:text-white">
          {profile.profilePhoto && (
            <img
              src={profile.profilePhoto}
              alt={profile.fullName}
              className="max-w-full max-h-[80vh] rounded-lg object-contain shadow-2xl"
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={cropModalOpen}
        onOpenChange={(open) => {
          setCropModalOpen(open);
          if (!open) clearCropPreview();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sesuaikan Foto</DialogTitle>
          </DialogHeader>
          {photoToCrop && (
            <PhotoCropper
              imageSrc={photoToCrop}
              onCropComplete={handleCropComplete}
              onCancel={() => {
                setCropModalOpen(false);
                clearCropPreview();
              }}
              isUploading={isUploading}
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
