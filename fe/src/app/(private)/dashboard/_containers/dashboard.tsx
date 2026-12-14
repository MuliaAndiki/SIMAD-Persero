'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { getRoleDashboardPath } from '@/configs/app.config';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, Loader2, LogOut, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * Halaman `/dashboard` — dispatcher berbasis role.
 *
 * Setelah role akun diketahui (GET /auth/me), pengguna diarahkan ke dashboard
 * sesuai role-nya. Menangani state error maupun role tidak dikenali dengan
 * aksi pemulihan (Coba Lagi / Keluar) agar pengguna tidak terjebak di layar muat.
 */
export default function DashboardDispatcher() {
  const api = useApi();
  const router = useRouter();

  const me = api.auth.query.me();
  const logout = api.auth.mutate.logout();
  const didRedirect = useRef(false);

  const target = me.data?.role ? getRoleDashboardPath(me.data.role) : '/dashboard';
  const hasInvalidRole = Boolean(
    !me.isPending && !me.isError && me.data && target === '/dashboard',
  );

  useEffect(() => {
    if (didRedirect.current || me.isPending || !me.data?.role) return;
    if (target !== '/dashboard') {
      didRedirect.current = true;
      router.replace(target);
    }
  }, [me.isPending, me.data?.role, router, target]);

  const handleLogout = async () => {
    try {
      await logout.mutateAsync({});
    } finally {
      router.replace('/login');
    }
  };

  if (me.isError || hasInvalidRole) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4">
        <Card className="flex w-full max-w-md flex-col gap-4 border-destructive/30 bg-destructive/5 p-5 text-destructive">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">
                {hasInvalidRole ? 'Peran akun tidak dikenali' : 'Gagal memuat data akun'}
              </p>
              <p className="break-words text-xs opacity-90">
                {hasInvalidRole
                  ? 'Akun Anda belum memiliki halaman dashboard yang valid. Silakan muat ulang atau masuk kembali.'
                  : me.error?.message || 'Tidak dapat memeriksa sesi akun Anda saat ini.'}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void me.refetch();
              }}
              className="min-h-9 flex-1 bg-background text-foreground pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={logout.isPending}
              onClick={() => {
                void handleLogout();
              }}
              className="min-h-9 flex-1 pointer-coarse:min-h-11"
            >
              <LogOut className="mr-1.5 size-3.5" />
              Keluar
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <Loader2 className="size-6 animate-spin text-primary" />
      <div className="flex w-full max-w-xs flex-col items-center gap-1">
        <p className="text-sm text-muted-foreground">Mengalihkan ke dashboard Anda…</p>
      </div>
    </div>
  );
}
