import { Button } from "@/components/atoms/button";
import { Separator } from "@/components/atoms/separator";
import { LoginForm } from "@/components/organisms/LoginForm";
import type { LoginBody, RememberedAccount } from "@/types/api/auth.types";
import { GoogleLogin } from "@react-oauth/google";
import Image from "next/image";
import type React from "react";

export interface LoginSectionProps {
  state: {
    formLogin: LoginBody;
    showPassword?: boolean;
    isPending: boolean;
    rememberedAccount?: RememberedAccount | null;
  };
  service: {
    handleSubmit: (event: React.FormEvent) => void;
    onFormChange: (newForm: Partial<LoginBody>) => void;
    onClearSavedEmail?: () => void;
    setShowPassword?: (show: boolean) => void;
    handleGoogleLogin: (credential: string) => void;
    handleGoogleError?: () => void;
  };
}

export function LoginSection({ state, service }: LoginSectionProps) {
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
              Masuk
            </h1>
            <p className="text-sm text-foreground/60">SIMAD PLN Persero</p>
          </div>

          <LoginForm
            formLogin={state.formLogin}
            isPending={state.isPending}
            rememberedAccount={state.rememberedAccount}
            onSubmit={service.handleSubmit}
            onChange={service.onFormChange}
            onClearSavedEmail={service.onClearSavedEmail}
          />

          <div className="my-6 flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs text-muted-foreground">atau</span>
            <Separator className="flex-1" />
          </div>

          <div className="relative min-h-11">
            <Button
              variant="outline"
              type="button"
              className="pointer-events-none h-11 w-full select-none"
              tabIndex={-1}
              aria-hidden="true"
              disabled={state.isPending}
            >
              <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.667s3.773-8.667 8.6-8.667c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                />
              </svg>
              Masuk dengan Google
            </Button>

            {!state.isPending && (
              <div className="absolute inset-0 flex items-center justify-center overflow-hidden opacity-0">
                <GoogleLogin
                  onSuccess={({ credential }) => {
                    if (credential) service.handleGoogleLogin(credential);
                  }}
                  onError={service.handleGoogleError}
                  theme="outline"
                  shape="rectangular"
                  size="large"
                  text="signin_with"
                  width="100%"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
