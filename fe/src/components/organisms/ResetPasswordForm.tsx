import { Button } from '@/components/atoms/button';
import { PasswordStrengthMeter } from '@/components/organisms/form/PasswordStrengthField';
import TextField from '@/core/components/text-field';
import type { ResetPasswordBody } from '@/types/api/auth.types';
import { checkPasswordCriteria } from '@/utils/password-validation';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type React from 'react';

export interface ResetPasswordFormErrors {
  password?: string;
  confirmPassword?: string;
}

export interface ResetPasswordFormProps {
  formReset: ResetPasswordBody;
  isPending: boolean;
  errors?: ResetPasswordFormErrors;
  onSubmit: (event: React.FormEvent) => void;
  onChange: (newForm: Partial<ResetPasswordBody>) => void;
  confirmPassword: string;
  setConfirmPassword: React.Dispatch<React.SetStateAction<string>>;
}

export function ResetPasswordForm({
  formReset,
  isPending,
  errors,
  onSubmit,
  onChange,
  confirmPassword,
  setConfirmPassword,
}: ResetPasswordFormProps) {
  const criteria = checkPasswordCriteria(formReset.password);
  const hasConfirmInput = confirmPassword.length > 0;
  const passwordsMatch = hasConfirmInput && formReset.password === confirmPassword;
  const liveConfirmError =
    errors?.confirmPassword ||
    (hasConfirmInput && !passwordsMatch ? 'Konfirmasi kata sandi tidak cocok' : undefined);

  const isButtonDisabled =
    isPending || !criteria.isValid || !confirmPassword || formReset.password !== confirmPassword;

  if (!formReset.token) {
    return (
      <div className="bg-destructive/10 text-destructive p-4 rounded-lg flex items-start space-x-3 mb-6">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
        <p className="text-sm">
          Tautan reset kata sandi tidak valid atau tidak menyertakan token yang diperlukan.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="space-y-2.5">
        <TextField
          label="Kata Sandi Baru:"
          id="password"
          name="password"
          type="password"
          placeholder="Masukkan kata sandi baru"
          value={formReset.password}
          onChange={(e) => onChange({ password: e.target.value })}
          disabled={isPending}
          error={errors?.password}
          required
        />

        <PasswordStrengthMeter value={formReset.password} />
      </div>

      <div className="space-y-1.5">
        <TextField
          label="Konfirmasi Kata Sandi Baru:"
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          placeholder="Konfirmasi kata sandi baru"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={isPending}
          error={liveConfirmError}
          required
        />
        {passwordsMatch && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-3.5 shrink-0" />
            <span>Konfirmasi kata sandi cocok</span>
          </p>
        )}
      </div>

      <Button
        type="submit"
        className="w-full h-12 text-base font-semibold"
        variant="default"
        disabled={isButtonDisabled}
      >
        {isPending ? 'Menyimpan...' : 'Simpan Kata Sandi'}
      </Button>
    </form>
  );
}
