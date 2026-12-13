import { Button } from '@/components/atoms';
import { CheckCircle2, LayoutDashboard, Loader2, RefreshCw, XCircle } from 'lucide-react';

export type MagicLinkStatus = 'verifying' | 'success' | 'error';

export interface MagicLinkSectionProps {
  state: {
    status: MagicLinkStatus;
    message: string;
  };
  service: {
    onRetry: () => void;
    onGoToLogin: () => void;
    onGoToDashboard: () => void;
  };
}

export function MagicLinkSection({ state, service }: MagicLinkSectionProps) {
  const { status, message } = state;

  return (
    <section className="flex min-h-[100dvh] items-center justify-center bg-muted px-4 py-8">
      <div className="card-glass w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-xl">
        <div className="p-5 sm:px-8 sm:py-10">
          <div className="mb-6 text-center sm:mb-8">
            <h1 className="mb-2 text-2xl font-bold text-foreground sm:text-3xl">
              Masuk via Tautan
            </h1>
            <p className="text-sm text-muted-foreground">
              Sistem Informasi Manajemen Magang &amp; Absensi Digital
            </p>
          </div>

          <div className="flex flex-col items-center gap-4 text-center">
            {status === 'verifying' ? (
              <>
                <Loader2 className="size-14 animate-spin text-primary" />
                <p className="min-w-0 break-words text-sm text-muted-foreground">{message}</p>
              </>
            ) : null}

            {status === 'success' ? (
              <>
                <CheckCircle2 className="size-14 text-emerald-600 dark:text-emerald-400" />
                <p className="text-base font-semibold text-foreground">Masuk Berhasil</p>
                <p className="min-w-0 break-words text-sm text-muted-foreground">{message}</p>
                <Button className="mt-2 min-h-11 w-full" onClick={service.onGoToDashboard}>
                  Ke Dasbor
                  <LayoutDashboard className="ml-2 size-4" />
                </Button>
              </>
            ) : null}

            {status === 'error' ? (
              <>
                <XCircle className="size-14 text-destructive" />
                <p className="text-base font-semibold text-foreground">Masuk Gagal</p>
                <p className="min-w-0 break-words text-sm text-muted-foreground">{message}</p>
                <div className="mt-2 flex w-full flex-col gap-2">
                  <Button variant="outline" className="min-h-11 w-full" onClick={service.onRetry}>
                    <RefreshCw className="mr-2 size-4" />
                    Coba Lagi
                  </Button>
                  <Button variant="ghost" className="min-h-11 w-full" onClick={service.onGoToLogin}>
                    Kembali ke Masuk
                  </Button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
