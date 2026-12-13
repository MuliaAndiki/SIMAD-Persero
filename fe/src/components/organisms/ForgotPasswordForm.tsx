import { Button } from '@/components/atoms/button';
import TextField from '@/core/components/text-field';
import type { ForgotPasswordBody } from '@/types/api/auth.types';
import { AlertCircle, MailCheck } from 'lucide-react';
import type React from 'react';

export interface ForgotPasswordFormProps {
  formForgot: ForgotPasswordBody;
  isPending: boolean;
  isSuccess: boolean;
  errorMessage?: string;
  onSubmit: (event: React.FormEvent) => void;
  onChange: (newForm: Partial<ForgotPasswordBody>) => void;
}

export function ForgotPasswordForm({
  formForgot,
  isPending,
  isSuccess,
  errorMessage,
  onSubmit,
  onChange,
}: ForgotPasswordFormProps) {
  if (isSuccess) {
    return (
      <div className="flex flex-col items-center justify-center space-y-4 py-6 text-center">
        <div className="mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <MailCheck className="h-8 w-8 text-primary" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">Surel Terkirim</h3>
        <p className="text-sm text-foreground/70">
          Silakan cek <span className="font-bold">Kotak Masuk</span> surel atau {''}
          <span className="font-bold">Folder Spam</span> Anda dan ikuti instruksi untuk mengatur
          ulang kata sandi Anda.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <TextField
        label="Surel Terdaftar"
        id="email"
        name="email"
        type="email"
        placeholder="Masukkan surel Anda"
        value={formForgot.email}
        onChange={(e) => onChange({ email: e.target.value })}
        disabled={isPending}
        required
      />

      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{errorMessage}</span>
        </div>
      )}

      <Button
        type="submit"
        className="min-h-11 w-full text-base font-semibold"
        variant="default"
        disabled={isPending || !formForgot.email.trim()}
      >
        {isPending ? 'Mengirim...' : 'Kirim Tautan Reset'}
      </Button>
    </form>
  );
}
