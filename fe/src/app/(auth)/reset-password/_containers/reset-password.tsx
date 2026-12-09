'use client';

import type { ResetPasswordFormErrors } from '@/components/organisms/ResetPasswordForm';
import { ResetPasswordSection } from '@/components/page/auth/reset-password/ResetPasswordSection';
import { useApi } from '@/hooks/useService/useApi';
import type { ResetPasswordBody } from '@/types/api/auth.types';
import { validatePasswordPolicy } from '@/utils/password-validation';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

export default function ResetPasswordContainer() {
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Extract token from URL search params (e.g., ?token=xyz123)
  const tokenParams = searchParams?.get('token') || '';

  const [formReset, setFormReset] = useState<ResetPasswordBody>({
    token: tokenParams,
    password: '',
  });
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [errors, setErrors] = useState<ResetPasswordFormErrors>({});

  const resetPassword = api.auth.mutate.resetPassword();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const nextErrors: ResetPasswordFormErrors = {};
    const passwordError = validatePasswordPolicy(formReset.password);
    if (passwordError) {
      nextErrors.password = passwordError;
    }
    if (!confirmPassword || confirmPassword !== formReset.password) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak cocok';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    resetPassword.mutate(formReset, {
      onSuccess: () => {
        router.push('/login?reset_success=true');
      },
    });
  };

  const handleFormChange = (newForm: Partial<ResetPasswordBody>) => {
    setFormReset((prev) => ({ ...prev, ...newForm }));
    if (newForm.password !== undefined) {
      setErrors((prev) => ({ ...prev, password: undefined }));
    }
  };

  const handleConfirmPasswordChange: React.Dispatch<React.SetStateAction<string>> = (value) => {
    setConfirmPassword(value);
    setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
  };

  return (
    <ResetPasswordSection
      state={{
        formReset,
        errors,
        isPending: resetPassword.isPending,
        confirmPassword,
        setConfirmPassword: handleConfirmPasswordChange,
      }}
      service={{
        handleSubmit,
        onFormChange: handleFormChange,
      }}
    />
  );
}
