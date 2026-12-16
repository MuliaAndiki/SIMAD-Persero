'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { formatShortDateId } from '@/utils/archive-duration';
import { Archive, Award, Home, Lock } from 'lucide-react';
import Link from 'next/link';

export type ArchivedLockedSection =
  | 'attendance'
  | 'history'
  | 'application'
  | 'onboarding'
  | 'profile'
  | 'skills';

const SECTION_LABELS: Record<ArchivedLockedSection, { title: string; detail: string }> = {
  attendance: {
    title: 'Absensi Sudah Diarsipkan',
    detail:
      'Masa magang Anda telah selesai dan akun berada pada mode Arsip Alumni (Read-Only). Pencatatan absensi harian dinonaktifkan serta log detail telah diringkas ke Resume Alumni.',
  },
  history: {
    title: 'Riwayat Detail Sudah Diringkas',
    detail:
      'Log absensi harian dan pengajuan koreksi telah diringkas menjadi angka statistik di Resume Alumni setelah masa inaktif 60 hari.',
  },
  application: {
    title: 'Pengajuan Magang Terkunci',
    detail:
      'Akun Anda berada pada mode Arsip Alumni (Read-Only) sehingga pembuatan atau perubahan pengajuan magang tidak lagi tersedia.',
  },
  onboarding: {
    title: 'Orientasi Magang Sudah Selesai & Diarsipkan',
    detail:
      'Materi orientasi dan jejak progress onboarding telah diarsipkan. Anda tetap dapat melihat Resume Alumni serta verifikasi sertifikat.',
  },
  profile: {
    title: 'Profil Magang dalam Mode Read-Only',
    detail:
      'Akun Anda berada pada mode Arsip Alumni (Read-Only). Informasi akademik dan penempatan tetap tersimpan untuk kebutuhan arsip dan alumni.',
  },
  skills: {
    title: 'Daftar Keterampilan dalam Mode Read-Only',
    detail:
      'Perubahan keterampilan dinonaktifkan karena akun magang telah masuk ke mode Arsip Alumni.',
  },
};

export interface ArchivedAlumniNoticeCardProps {
  section: ArchivedLockedSection;
  archivedAt?: string | null;
}

/**
 * Penanda akses terkunci ketika akun peserta magang sudah masuk mode Arsip Alumni (Read-Only).
 */
export function ArchivedAlumniNoticeCard({ section, archivedAt }: ArchivedAlumniNoticeCardProps) {
  const copy = SECTION_LABELS[section];

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 sm:gap-6 py-2 sm:py-4">
      <Card className="gap-0 border-border bg-card py-0 shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 p-4 text-center sm:gap-5 sm:p-8">
          <div className="relative flex size-14 items-center justify-center rounded-2xl bg-muted text-foreground">
            <Archive className="size-7" />
            <span className="absolute -right-1.5 -bottom-1.5 flex size-6 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
              <Lock className="size-3" />
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <Badge variant="secondary">Mode Arsip Alumni (Read-Only)</Badge>
            <h1 className="text-xl font-bold tracking-tight text-foreground">{copy.title}</h1>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">{copy.detail}</p>
            {archivedAt ? (
              <p className="text-xs text-muted-foreground">
                Diarsipkan sejak{' '}
                <span className="font-medium text-foreground">{formatShortDateId(archivedAt)}</span>
              </p>
            ) : null}
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button asChild size="sm" className="min-h-10 pointer-coarse:min-h-11">
              <Link href="/intern/dashboard">
                <Home className="mr-1.5 size-4" />
                Lihat Resume Alumni
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="min-h-10 pointer-coarse:min-h-11"
            >
              <Link href="/intern/certificate">
                <Award className="mr-1.5 size-4" />
                Sertifikat & Verifikasi QR
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
