'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { diffDaysFromToday } from '@/utils/date-utils';
import { formatDate } from '@/utils/string.format';
import { Briefcase, CalendarClock, ClipboardCheck, Home, IdCard, Lock, MapPin } from 'lucide-react';
import Link from 'next/link';

export interface PendingAttendanceNoticeCardProps {
  section: 'attendance' | 'history';
  startDate?: string | null;
  endDate?: string | null;
  officeName?: string | null;
  departmentName?: string | null;
}

export function PendingAttendanceNoticeCard({
  section,
  startDate,
  endDate,
  officeName,
  departmentName,
}: PendingAttendanceNoticeCardProps) {
  const title =
    section === 'attendance'
      ? 'Absensi Belum Dapat Diakses'
      : 'Riwayat Absensi Belum Dapat Diakses';

  const startLabel = startDate ? formatDate(startDate) : null;
  const endLabel = endDate ? formatDate(endDate) : null;
  const daysRemaining = startDate ? diffDaysFromToday(startDate) : null;

  const countdownLabel =
    daysRemaining === null
      ? null
      : daysRemaining <= 0
        ? 'Segera aktif hari ini'
        : daysRemaining === 1
          ? 'Besok (1 hari lagi)'
          : `${daysRemaining} hari lagi`;

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 sm:gap-6 py-2 sm:py-4">
      <Card className="gap-0 border-amber-500/30 bg-card py-0 shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 p-4 text-center sm:gap-5 sm:p-8">
          <div className="relative flex size-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <CalendarClock className="size-7" />
            <span className="absolute -right-1.5 -bottom-1.5 flex size-6 items-center justify-center rounded-full border-2 border-background bg-amber-500 text-white">
              <Lock className="size-3" />
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
            >
              Status Magang: Menunggu
            </Badge>
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">{title}</h1>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
              Status magang Anda saat ini masih <strong className="text-foreground">PENDING</strong>
              . Akses absensi dan riwayat kehadiran akan{' '}
              <strong className="text-foreground">
                otomatis terbuka pada tanggal masuk yang telah ditentukan
              </strong>
              {startLabel ? (
                <>
                  , yaitu <strong className="text-foreground">{startLabel}</strong>.
                </>
              ) : (
                '.'
              )}{' '}
              Sambil menunggu hari masuk, Anda sudah dapat mengunduh ID Card sebagai bukti hadir
              saat pertama kali datang ke kantor.
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5 sm:gap-3 rounded-xl border bg-muted/40 p-3.5 sm:p-4 text-left text-xs">
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">Tanggal Masuk Otomatis Aktif</span>
              <span className="text-sm font-semibold text-foreground">
                {startLabel ?? 'Menunggu jadwal'}
              </span>
              {countdownLabel && (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {countdownLabel}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">Periode Magang</span>
              <span className="text-sm font-medium text-foreground">
                {startLabel && endLabel ? `${startLabel} – ${endLabel}` : '-'}
              </span>
            </div>

            {officeName && (
              <div className="flex items-start gap-1.5 text-muted-foreground">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">Kantor:</strong> {officeName}
                </span>
              </div>
            )}

            {departmentName && (
              <div className="flex items-start gap-1.5 text-muted-foreground">
                <Briefcase className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">Departemen:</strong> {departmentName}
                </span>
              </div>
            )}
          </div>

          <div className="flex w-full flex-col gap-2 pt-1 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
            <Button asChild className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11">
              <Link href="/intern/id-card">
                <IdCard className="size-4" />
                Siapkan ID Card
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11"
            >
              <Link href="/intern/onboarding">
                <ClipboardCheck className="size-4" />
                Lihat Orientasi
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11"
            >
              <Link href="/intern/dashboard">
                <Home className="size-4" />
                Kembali ke Beranda
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
