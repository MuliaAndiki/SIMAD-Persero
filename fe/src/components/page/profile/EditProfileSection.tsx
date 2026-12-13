import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import type { ProfileResponse } from '@/types/api/user.types';
import { profileBasePath } from '@/utils/profile-path';
import { AlertCircle, ArrowLeft, Loader2, RotateCcw, Save, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';

/** State yang disuplai container — section murni presentasi. */
export interface EditProfileSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  profile: ProfileResponse | null;
  isUpdating: boolean;
}

/** Aksi dari container (mutation) — section hanya memanggil. */
export interface EditProfileSectionService {
  onUpdateProfile: (data: { fullName: string }) => void | Promise<void>;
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

  const backPath = profileBasePath(profile.role);

  return (
    <section className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 min-h-9 w-fit pointer-coarse:min-h-11"
        >
          <Link href={backPath}>
            <ArrowLeft className="size-4" />
            Kembali ke Profil
          </Link>
        </Button>
        <h1 className="text-xl font-bold text-foreground sm:text-2xl">Ubah Profil</h1>
        <p className="text-sm text-muted-foreground">
          Perbarui nama lengkap yang terhubung dengan akun Anda.
        </p>
      </header>

      <EditProfileForm
        profile={profile}
        isUpdating={state.isUpdating}
        onUpdateProfile={service.onUpdateProfile}
      />
    </section>
  );
}

/** Form edit nama lengkap. */
function EditProfileForm({
  profile,
  isUpdating,
  onUpdateProfile,
}: {
  profile: ProfileResponse;
  isUpdating: boolean;
  onUpdateProfile: (data: { fullName: string }) => void | Promise<void>;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [localError, setLocalError] = useState<string | null>(null);

  // Path kembali menyesuaikan role (dari GET /users/profile).
  const backPath = profileBasePath(profile.role);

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
          Saat ini hanya nama lengkap yang dapat diubah secara mandiri.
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
              <Link href={backPath}>Batal</Link>
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
              className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
            >
              {isUpdating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {isUpdating ? 'Menyimpan…' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
