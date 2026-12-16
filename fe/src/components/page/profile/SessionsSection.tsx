'use client';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import type { AuthSession } from '@/types/api/auth.types';
import type { AlertContexType } from '@/types/ui';
import { profileBasePath } from '@/utils/profile-path';
import { formatDate } from '@/utils/string.format';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Key,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';

export interface SessionsSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  sessions: AuthSession[];
  isRevoking: boolean;
  role?: string | null;
  ns: AlertContexType;
}

export interface SessionsSectionService {
  onRevokeSession: (sessionId: string) => void;
  onLogoutAll: () => void;
  onDeleteAccount: () => void;
  onRetry?: () => void;
}

export interface SessionsSectionProps {
  state: SessionsSectionState;
  service: SessionsSectionService;
}

export function SessionsSection({ state, service }: SessionsSectionProps) {
  const basePath = profileBasePath(state.role);

  if (state.isPending) {
    return (
      <PhantomSkeleton loading>
        <div className="flex flex-col gap-6">
          <div className="h-8 w-40 rounded-md bg-muted" />
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 @3xl/main:grid-cols-3">
            <Card className="h-20" />
            <Card className="h-20" />
            <Card className="col-span-2 h-20 @3xl/main:col-span-1" />
          </div>
          <Card className="h-64" />
        </div>
      </PhantomSkeleton>
    );
  }

  if (state.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Button asChild variant="ghost" size="sm" className="w-fit">
          <Link href={basePath}>
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Profil
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold">Gagal memuat sesi aktif</span>
              <span className="break-words opacity-90">
                {state.errorMessage || 'Terjadi kesalahan saat mengambil data sesi.'}
              </span>
            </div>
          </div>
          {service.onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={service.onRetry}
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      </div>
    );
  }

  const currentSession = state.sessions.find((s) => s.isCurrent);
  const otherSessionsCount = state.sessions.filter((s) => !s.isCurrent).length;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Top Nav & Header */}
      <div className="flex flex-col gap-2">
        <div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="-ml-2 w-fit min-h-9 pointer-coarse:min-h-11 text-muted-foreground hover:text-foreground"
          >
            <Link href={basePath}>
              <ArrowLeft className="mr-1.5 size-4" />
              Kembali ke Profil
            </Link>
          </Button>
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Perangkat & Sesi Aktif
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Pantau dan kelola sesi masuk akun Anda di berbagai perangkat dan browser.
          </p>
        </div>
      </div>

      {/* High-Density Metrics Summary Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 @3xl/main:grid-cols-3">
        <Card className="flex min-w-0 flex-col justify-between gap-1 sm:gap-1.5 p-2.5 sm:p-3.5 border-border/70 hover:border-border shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-medium text-muted-foreground">Sesi Aktif</span>
            <div className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Laptop className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1.5">
            <div className="flex items-baseline gap-1">
              <span className="text-lg sm:text-2xl font-bold font-mono tracking-tight text-foreground leading-tight">
                {state.sessions.length}
              </span>
              <span className="text-xs text-muted-foreground">Perangkat</span>
            </div>
            <span className="hidden sm:inline text-xs text-muted-foreground">Akses Terhubung</span>
          </div>
        </Card>

        <Card className="flex min-w-0 flex-col justify-between gap-1 sm:gap-1.5 p-2.5 sm:p-3.5 border-border/70 hover:border-border shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-medium text-muted-foreground">Keamanan</span>
            <div className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1.5">
            <span className="text-xs sm:text-sm font-semibold text-foreground">Terlindungi</span>
            <Badge
              variant="outline"
              className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-[10px] sm:text-xs px-1.5 py-0"
            >
              JWT
            </Badge>
          </div>
        </Card>

        <Card className="col-span-2 flex min-w-0 flex-col justify-between gap-1 sm:gap-1.5 p-2.5 sm:p-3.5 border-border/70 hover:border-border shadow-2xs @3xl/main:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-medium text-muted-foreground">
              Sesi Masuk Aktif
            </span>
            <div className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-400">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-foreground break-words">
              {currentSession ? formatDate(currentSession.createdAt) : '-'}
            </span>
            <span className="text-xs text-muted-foreground shrink-0">Waktu Login</span>
          </div>
        </Card>
      </div>

      {/* Active Sessions List */}
      <Card>
        <CardHeader className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center @2xl/main:justify-between border-b">
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Monitor className="size-5 shrink-0 text-primary" />
              Daftar Perangkat Terhubung
            </CardTitle>
            <CardDescription>
              Semua browser yang memiliki akses masuk aktif ke akun SIMAD ini.
            </CardDescription>
          </div>
          {otherSessionsCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full @2xl/main:w-auto min-h-9 pointer-coarse:min-h-11 text-destructive border-destructive/20 hover:bg-destructive/10"
              onClick={service.onLogoutAll}
              disabled={state.isRevoking}
            >
              {state.isRevoking ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <LogOut className="mr-2 size-4" />
              )}
              Keluar Semua Perangkat Lain ({otherSessionsCount})
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {state.sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <ShieldCheck className="size-12 text-muted-foreground/50 mb-2" />
              <p className="text-sm font-medium text-foreground">Tidak Ada Sesi Aktif</p>
              <p className="text-xs text-muted-foreground">
                Tidak ada sesi masuk lain yang ditemukan.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {state.sessions.map((session) => (
                <div
                  key={session.id}
                  className={`group relative flex flex-col gap-3 @xl/main:flex-row @xl/main:items-center justify-between rounded-xl border p-4 transition-all duration-200 ${
                    session.isCurrent
                      ? 'border-primary/40 bg-primary/5 shadow-sm'
                      : 'bg-card hover:bg-muted/30 hover:border-muted-foreground/20'
                  }`}
                >
                  <div className="flex min-w-0 items-start sm:items-center gap-3.5">
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                        session.isCurrent
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      <Laptop className="size-5" />
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="break-all font-semibold text-foreground text-sm sm:text-base">
                          Sesi ID: {session.id.slice(0, 12)}...
                        </span>
                        {session.isCurrent ? (
                          <Badge
                            variant="default"
                            className="gap-1 bg-emerald-700 hover:bg-emerald-700 text-white text-xs px-2 py-0.5 whitespace-normal"
                          >
                            <span className="size-1.5 rounded-full bg-white animate-pulse shrink-0" />
                            Sesi Saat Ini (Perangkat Ini)
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-muted-foreground">
                            Perangkat Lain
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          <strong>Dibuat:</strong> {formatDate(session.createdAt)}
                        </span>
                        <span>
                          <strong>Kedaluwarsa:</strong> {formatDate(session.expiresAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!session.isCurrent && (
                    <div className="flex items-center justify-end border-t pt-3 @xl/main:border-t-0 @xl/main:pt-0 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full @xl/main:w-auto min-h-9 pointer-coarse:min-h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => service.onRevokeSession(session.id)}
                        disabled={state.isRevoking}
                      >
                        {state.isRevoking ? (
                          <Loader2 className="mr-1.5 size-4 animate-spin" />
                        ) : (
                          <Trash2 className="mr-1.5 size-4" />
                        )}
                        Cabut Akses Sesi
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Security Guidance Card */}
      <Card className="bg-muted/20 border-dashed">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="size-4 text-primary" />
            Tips Keamanan Akun SIMAD
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-1 gap-3 @xl/main:grid-cols-2 text-xs text-muted-foreground">
            <li className="flex items-start gap-2">
              <Key className="size-4 shrink-0 text-primary mt-0.5" />
              <span>
                Ganti kata sandi Anda secara berkala jika menyadari ada aktivitas mencurigakan.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <LogOut className="size-4 shrink-0 text-primary mt-0.5" />
              <span>
                Gunakan tombol <strong>"Keluar Semua Perangkat Lain"</strong> apabila merasa ada
                yang menggunakan akun Anda dari perangkat lain.
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card className="bg-muted/20 border-dashed">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">Hapus Akun Anda</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-muted-foreground">
              Menghapus akun akan mencabut seluruh sesi dan menonaktifkan akses Anda secara
              permanen.
            </span>
            <Button
              variant={'destructive'}
              className="w-full sm:w-fit shrink-0 min-h-9 pointer-coarse:min-h-11"
              disabled={state.isPending}
              onClick={() =>
                state.ns.confirm({
                  title: 'Apakah Anda Ingin Menghapus Akun Anda?',
                  deskripsi: 'Anda tidak dapat memulihkan akun setelah dihapus.',
                  icon: 'warning',
                  onConfirm: () => {
                    service.onDeleteAccount();
                  },
                })
              }
            >
              Hapus Akun Anda
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
