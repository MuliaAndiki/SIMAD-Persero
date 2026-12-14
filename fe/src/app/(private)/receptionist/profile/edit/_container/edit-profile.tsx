'use client';

import { DetailField } from '@/components/atoms/DetailField';
import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, ArrowLeft, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

/**
 * Halaman informasi profil Receptionist (/receptionist/profile/edit).
 * Kebijakan RBAC backend (userRoutes.ts PATCH /users/profile) membatasi perubahan
 * profil dasar agar hanya dikelola HR Admin, sehingga rute ini menyajikan status
 * read-only dan jalur perubahan kata sandi yang diizinkan tanpa memicu HTTP 403.
 */
export default function ReceptionistEditProfileContainer() {
  const api = useApi();
  const profile = api.user.query.profile();

  if (profile.isPending) {
    return (
      <PhantomSkeleton loading>
        <Card className="h-64" />
      </PhantomSkeleton>
    );
  }

  if (profile.isError) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium text-foreground">Gagal memuat profil</span>
            <span className="break-words text-muted-foreground">
              {profile.error?.message ||
                'Terjadi kesalahan saat mengambil data profil. Silakan coba lagi.'}
            </span>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void profile.refetch()}>
          Coba Lagi
        </Button>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
          <Link href="/receptionist/profile">
            <ArrowLeft className="size-4" />
            Kembali ke Profil
          </Link>
        </Button>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Informasi Profil Akun</h1>
          <p className="text-sm text-muted-foreground">
            Perubahan data akun Resepsionis dikelola secara terpusat oleh HR Admin.
          </p>
        </div>
      </header>

      <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-semibold text-foreground">Pengeditan Profil Dibatasi Sistem</p>
          <p className="break-words text-xs text-muted-foreground">
            Sesuai kebijakan akses peran Resepsionis, nama lengkap dan penugasan kantor hanya dapat
            diperbarui oleh HR Admin. Anda tetap dapat mengganti foto profil, surel, dan kata sandi
            secara mandiri.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="size-4 text-primary" />
            Data Akun Saat Ini
          </CardTitle>
          <CardDescription>
            Hubungi HR Admin apabila terdapat kesalahan penulisan nama atau penempatan kantor.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-2">
            <DetailField label="Nama Lengkap" value={profile.data?.fullName} />
            <DetailField label="Surel" value={profile.data?.email} valueClassName="break-all" />
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t pt-4 sm:flex-row sm:justify-end">
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href="/receptionist/profile">Kembali ke Profil</Link>
            </Button>
            <Button asChild className="w-full sm:w-auto">
              <Link href="/receptionist/profile/password">
                <KeyRound className="size-4" />
                Ganti Kata Sandi
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
