import {
  ResetPasswordForm,
  type ResetPasswordFormErrors,
} from "@/components/organisms/ResetPasswordForm";
import type { ResetPasswordBody } from "@/types/api/auth.types";
import Image from "next/image";
import type React from "react";

export interface ResetPasswordSectionProps {
  state: {
    formReset: ResetPasswordBody;
    errors?: ResetPasswordFormErrors;
    confirmPassword: string;
    setConfirmPassword: React.Dispatch<React.SetStateAction<string>>;
    isPending: boolean;
  };
  service: {
    handleSubmit: (event: React.FormEvent) => void;
    onFormChange: (newForm: Partial<ResetPasswordBody>) => void;
  };
}

export function ResetPasswordSection({
  state,
  service,
}: ResetPasswordSectionProps) {
  return (
    <section className="min-h-screen flex items-center justify-center bg-muted px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-xl card-glass">
        <div className="p-5 sm:px-8 sm:py-10">
          <div className="mb-6 text-center sm:mb-8">
            <div className="flex w-full justify-center">
              <Image
                alt="logo"
                src={"/images/logo.png"}
                height={86}
                width={86}
              />
            </div>
            <h1 className="mb-2 text-2xl font-bold text-foreground sm:text-3xl">
              Atur Ulang Kata Sandi
            </h1>
            <p className="text-sm text-foreground/60">SIMAD PLN Persero</p>
          </div>

          <ResetPasswordForm
            formReset={state.formReset}
            isPending={state.isPending}
            errors={state.errors}
            onSubmit={service.handleSubmit}
            onChange={service.onFormChange}
            confirmPassword={state.confirmPassword}
            setConfirmPassword={state.setConfirmPassword}
          />
        </div>
      </div>
    </section>
  );
}
