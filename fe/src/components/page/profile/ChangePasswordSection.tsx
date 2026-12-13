'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { PasswordStrengthField } from '@/components/organisms/form/PasswordStrengthField';
import { DecoratedInput } from '@/components/wrapper';
import { validatePasswordPolicy } from '@/utils/password-validation';
import { AlertCircle, ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Save } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';

/** State yang disuplai container — section murni presentasi. */
export interface ChangePasswordSectionState {
  isChangingPassword: boolean;
  /** Path halaman profil sesuai role — dipakai tombol Batal. */
  backPath?: string;
}

/** Aksi dari container (mutation) — section hanya memanggil. */
export interface ChangePasswordSectionService {
  onChangePassword: (data: {
    oldPassword: string;
    newPassword: string;
  }) => void | Promise<void>;
}

export interface ChangePasswordSectionProps {
  state: ChangePasswordSectionState;
  service: ChangePasswordSectionService;
}

export function ChangePasswordSection({ state, service }: ChangePasswordSectionProps) {
  const backPath = state.backPath ?? '/intern/profile';

  return (
    <section className="flex flex-col gap-6 max-w-2xl">
      <div className="flex flex-col gap-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 w-fit min-h-9 pointer-coarse:min-h-11 text-muted-foreground hover:text-foreground"
        >
          <Link href={backPath}>
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Profil
          </Link>
        </Button>
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-foreground">Ganti Kata Sandi</h1>
          <p className="text-sm text-muted-foreground">
            Ganti kata sandi secara berkala untuk menjaga keamanan akun Anda.
          </p>
        </header>
      </div>

      <ChangePasswordForm
        isChangingPassword={state.isChangingPassword}
        backPath={backPath}
        onChangePassword={service.onChangePassword}
      />
    </section>
  );
}

/** Form ganti password (old + new + konfirmasi) dengan validasi kebijakan sandi. */
function ChangePasswordForm({
  isChangingPassword,
  backPath,
  onChangePassword,
}: {
  isChangingPassword: boolean;
  backPath: string;
  onChangePassword: (data: {
    oldPassword: string;
    newPassword: string;
  }) => void | Promise<void>;
}) {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);

    if (!oldPassword) {
      setLocalError('Kata Sandi lama wajib diisi.');
      return;
    }

    const policyError = validatePasswordPolicy(newPassword);
    if (policyError) {
      setLocalError(policyError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setLocalError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    onChangePassword({ oldPassword, newPassword });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4 text-primary" />
          Keamanan Akun
        </CardTitle>
        <CardDescription>
          Kata sandi baru minimal 8 karakter dan memenuhi kombinasi huruf besar, huruf kecil, angka,
          serta simbol.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="oldPassword" className="text-sm font-medium">
              Kata Sandi Lama
            </label>
            <DecoratedInput
              id="oldPassword"
              type={showOldPassword ? 'text' : 'password'}
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Masukkan kata sandi saat ini"
              autoComplete="current-password"
              iconRight={
                <button
                  type="button"
                  aria-label={
                    showOldPassword ? 'Sembunyikan kata sandi lama' : 'Tampilkan kata sandi lama'
                  }
                  onClick={() => setShowOldPassword((prev) => !prev)}
                  className="-mr-2 flex size-9 pointer-coarse:size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  {showOldPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              }
            />
          </div>

          <PasswordStrengthField
            id="newPassword"
            label="Kata Sandi Baru"
            value={newPassword}
            onChange={(val) => {
              setNewPassword(val);
              if (localError) setLocalError(null);
            }}
            showPassword={showNewPassword}
            onToggleShowPassword={() => setShowNewPassword((prev) => !prev)}
            placeholder="Minimal 8 karakter kuat"
            allowGenerate
            required
          />

          <div className="flex flex-col gap-2">
            <label htmlFor="confirmPassword" className="text-sm font-medium">
              Konfirmasi Kata Sandi Baru
            </label>
            <DecoratedInput
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="Ulangi kata sandi baru"
              autoComplete="new-password"
              iconRight={
                <button
                  type="button"
                  aria-label={
                    showConfirmPassword
                      ? 'Sembunyikan konfirmasi kata sandi'
                      : 'Tampilkan konfirmasi kata sandi'
                  }
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="-mr-2 flex size-9 pointer-coarse:size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              }
            />
          </div>

          {localError && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 break-words">{localError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end sm:gap-3">
            <Button
              asChild
              type="button"
              variant="outline"
              className="w-full sm:w-auto min-h-9 pointer-coarse:min-h-11"
            >
              <Link href={backPath}>Batal</Link>
            </Button>
            <Button
              type="submit"
              disabled={isChangingPassword}
              className="w-full sm:w-auto min-h-9 pointer-coarse:min-h-11"
            >
              {isChangingPassword ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {isChangingPassword ? 'Menyimpan...' : 'Ganti Kata Sandi'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
