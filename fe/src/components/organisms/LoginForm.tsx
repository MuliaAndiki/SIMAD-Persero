import { Button } from '@/components/atoms/button';
import TextField from '@/core/components/text-field';
import type { LoginBody, RememberedAccount } from '@/types/api/auth.types';
import Image from 'next/image';
import { useState } from 'react';
import type React from 'react';

export interface LoginFormProps {
  formLogin: LoginBody;
  isPending: boolean;
  rememberedAccount?: RememberedAccount | null;
  onSubmit: (event: React.FormEvent) => void;
  onChange: (newForm: Partial<LoginBody>) => void;
  onClearSavedEmail?: () => void;
}

export function LoginForm({
  formLogin,
  isPending,
  rememberedAccount,
  onSubmit,
  onChange,
  onClearSavedEmail,
}: LoginFormProps) {
  const [imageError, setImageError] = useState(false);

  const getInitial = (nameOrEmail?: string): string => {
    if (!nameOrEmail) return 'U';
    const clean = nameOrEmail.trim();
    return clean.length > 0 ? clean[0].toUpperCase() : 'U';
  };

  const getDisplayName = (): string => {
    if (rememberedAccount?.fullName?.trim()) {
      return rememberedAccount.fullName;
    }
    if (formLogin.email) {
      return formLogin.email.split('@')[0];
    }
    return 'Pengguna';
  };

  const hasRemembered = Boolean(rememberedAccount?.email);

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {hasRemembered ? (
        <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-gradient-to-br from-card via-muted/60 to-muted/30 p-3.5 shadow-sm sm:p-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {rememberedAccount?.avatarUrl && !imageError ? (
              <Image
                src={rememberedAccount.avatarUrl}
                alt={getDisplayName()}
                width={48}
                height={48}
                onError={() => setImageError(true)}
                className="size-11 shrink-0 rounded-full border-2 border-primary/30 object-cover shadow-sm sm:size-12"
              />
            ) : (
              <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-gradient-to-br from-primary via-primary/85 to-blue-600 text-lg font-bold text-primary-foreground shadow-md shadow-primary/20 sm:size-12">
                {getInitial(rememberedAccount?.fullName || formLogin.email)}
              </div>
            )}

            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold text-foreground break-words">
                {getDisplayName()}
              </span>
              <span className="text-xs text-muted-foreground break-all">
                {rememberedAccount?.email || formLogin.email}
              </span>
            </div>
          </div>

          {onClearSavedEmail && (
            <button
              type="button"
              onClick={onClearSavedEmail}
              className="min-h-9 shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary transition-all hover:bg-primary/10 hover:text-primary/80 pointer-coarse:min-h-11"
            >
              Ganti akun
            </button>
          )}
        </div>
      ) : (
        <TextField
          label="Surel"
          id="email"
          name="email"
          type="email"
          placeholder="Masukkan surel Anda"
          value={formLogin.email}
          onChange={(e) => onChange({ email: e.target.value })}
          disabled={isPending}
          required
        />
      )}

      <TextField
        label="Kata Sandi"
        id="password"
        name="password"
        type="password"
        placeholder="Masukkan kata sandi Anda"
        value={formLogin.password}
        onChange={(e) => onChange({ password: e.target.value })}
        disabled={isPending}
        required
        forgotPassword
      />

      <Button
        type="submit"
        className="w-full h-12 text-base font-semibold"
        variant="default"
        disabled={isPending}
      >
        {isPending ? 'Memproses...' : 'Masuk'}
      </Button>
    </form>
  );
}
