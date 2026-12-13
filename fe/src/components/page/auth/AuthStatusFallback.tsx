import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';

export interface AuthStatusFallbackProps {
  title: string;
}

/** Fallback `<Suspense>` bersama untuk halaman verifikasi token auth (mencegah layar kosong). */
export function AuthStatusFallback({ title }: AuthStatusFallbackProps) {
  return (
    <section
      aria-busy="true"
      aria-label={`Memuat ${title}`}
      className="flex min-h-[100dvh] items-center justify-center bg-muted px-4 py-8"
    >
      <div className="card-glass w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-xl">
        <div className="p-5 sm:px-8 sm:py-10">
          <div className="mb-6 text-center sm:mb-8">
            <h1 className="mb-2 text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
            <p className="text-sm text-muted-foreground">
              Sistem Informasi Manajemen Magang &amp; Absensi Digital
            </p>
          </div>

          <PhantomSkeleton loading>
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="size-14 rounded-full bg-muted" />
              <div className="h-4 w-56 rounded bg-muted" />
              <div className="mt-2 h-11 w-full rounded-md bg-muted" />
            </div>
          </PhantomSkeleton>
        </div>
      </div>
    </section>
  );
}
