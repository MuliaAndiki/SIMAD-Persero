import { ForgotPasswordForm } from "@/components/organisms/ForgotPasswordForm";
import type { ForgotPasswordBody } from "@/types/api/auth.types";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type React from "react";

export interface ForgotPasswordSectionProps {
  state: {
    formForgot: ForgotPasswordBody;
    isPending: boolean;
    isSuccess: boolean;
    errorMessage?: string;
  };
  service: {
    handleSubmit: (event: React.FormEvent) => void;
    onFormChange: (newForm: Partial<ForgotPasswordBody>) => void;
  };
}

export function ForgotPasswordSection({
  state,
  service,
}: ForgotPasswordSectionProps) {
  return (
    <section className="min-h-screen flex items-center justify-center bg-muted px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-xl card-glass">
        <div className="p-5 sm:px-8 sm:py-10">
          <Link
            href="/login"
            className="mb-6 inline-flex min-h-9 items-center text-sm text-foreground/70 transition-colors hover:text-primary pointer-coarse:min-h-11"
          >
            <ArrowLeft className="mr-2 size-4" />
            Kembali ke Masuk
          </Link>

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
              Lupa Kata Sandi
            </h1>
            <p className="text-sm text-foreground/60">
              Masukkan surel Anda dan kami akan mengirimkan instruksi untuk
              reset kata sandi.
            </p>
          </div>

          <ForgotPasswordForm
            formForgot={state.formForgot}
            isPending={state.isPending}
            isSuccess={state.isSuccess}
            errorMessage={state.errorMessage}
            onSubmit={service.handleSubmit}
            onChange={service.onFormChange}
          />
        </div>
      </div>
    </section>
  );
}
