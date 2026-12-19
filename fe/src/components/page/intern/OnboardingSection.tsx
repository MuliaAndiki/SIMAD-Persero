import {
  AlertTriangle,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  GraduationCap,
  IdCard,
  Loader2,
  Mail,
  MapPin,
  RotateCcw,
  Shirt,
  User,
  UserCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import type { InternshipResponse } from '@/types/api/internship.types';
import { getInternshipStatusLabel } from '@/utils/status-labels';
import { formatDate } from '@/utils/string.format';

/** State yang disuplai container — section murni presentasi. */
export interface OnboardingSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  internship: InternshipResponse | null;
  isSubmitting: boolean;
}

export interface OnboardingSectionProps {
  state: OnboardingSectionState;
  onRetry?: () => void;
}

/** Baris placeholder skeleton — key statis agar tidak memakai indeks array. */
const PLACEHOLDER_ROWS = Array.from({ length: 5 }, (_, i) => ({
  id: `orientasi-skeleton-${i}`,
}));

/** Ketentuan tata tertib yang wajib disetujui peserta magang. */
const TATA_TERTIB = [
  'Wajib hadir tepat waktu sesuai jadwal yang ditetapkan.',
  'Menggunakan pakaian rapi dan sopan selama kegiatan magang.',
  'Menjaga nama baik perusahaan dan kerahasiaan data perusahaan.',
  'Mengisi absensi harian melalui aplikasi pada saat masuk dan pulang.',
  'Melaporkan kendala atau ketidakhadiran kepada mentor.',
  'Mematuhi seluruh aturan dan ketentuan yang berlaku di lingkungan kerja.',
];

/** Jam kerja harian selama magang (Senin – Jumat). */
const JAM_KERJA = [
  { hari: 'Senin – Kamis', jam: '08.00 – 17.00' },
  { hari: 'Jumat', jam: '07.30 – 17.00' },
  { hari: 'Istirahat', jam: '12.30 – 13.30' },
];

/** Tata cara pakaian harian selama magang (Senin – Jumat). */
const PAKAIAN = [
  { hari: 'Senin', aturan: 'Hitam putih, jilbab hitam.' },
  { hari: 'Selasa', aturan: 'PDH Kampus.' },
  {
    hari: 'Rabu – Kamis',
    aturan: 'Menyesuaikan, yang penting rapi dan sopan.',
  },
  {
    hari: 'Jumat',
    aturan:
      'Ada 2 opsi: jika ada pengajian pakai batik; jika senam/olahraga pakai training pagi, siang Jumat ganti batik.',
  },
];

/** Skeleton loading halaman onboarding. */
function OnboardingLoading() {
  return (
    <PhantomSkeleton loading>
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          {PLACEHOLDER_ROWS.map((row) => (
            <div key={row.id} className="h-4 rounded bg-muted" />
          ))}
        </CardContent>
      </Card>
    </PhantomSkeleton>
  );
}

/** Pesan error — tampil jika query internship gagal. */
function OnboardingError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-medium text-destructive">Gagal memuat data</p>
          <p className="break-words text-muted-foreground">
            {message ?? 'Silakan muat ulang halaman untuk mencoba lagi.'}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
        >
          <RotateCcw className="mr-1.5 size-3.5" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

/** Belum ada magang yang disetujui. */
function NoInternshipCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpenCheck className="size-4 text-primary" />
          Belum Ada Pengajuan Disetujui
        </CardTitle>
        <CardDescription>
          Halaman ini hanya tersedia setelah pengajuan magang Anda disetujui oleh HR.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Setelah pengajuan disetujui, Anda dapat melihat informasi magang di halaman ini.
        </p>
      </CardContent>
    </Card>
  );
}

/** Informasi supervisor pembimbing yang bertanggung jawab. */
function SupervisorInfoCard({
  internship,
}: {
  internship: InternshipResponse;
}) {
  const assignment = internship.supervisorAssignments?.[0];
  const supervisor = assignment?.supervisor;

  return (
    <Card>
      <CardHeader className="space-y-0.5">
        <CardTitle className="flex items-center gap-2 text-base">
          <UserCheck className="size-4 text-primary" />
          Mentor Pembimbing
        </CardTitle>
        <CardDescription>Pembimbing yang bertanggung jawab selama Anda magang.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5 text-sm">
        {supervisor ? (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <User className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words font-medium">{supervisor.fullName}</span>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <Mail className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-all">{supervisor.email}</span>
            </div>
            {assignment?.assignedAt ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-4 shrink-0" />
                <span>Ditugaskan sejak {formatDate(assignment.assignedAt)}</span>
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-muted-foreground">Mentor pembimbing belum ditetapkan.</p>
        )}
      </CardContent>
    </Card>
  );
}

/** Jam kerja & tata cara pakaian harian selama magang. */
function WorkInfoCard() {
  return (
    <Card>
      <CardHeader className="space-y-0.5">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="size-4 text-primary" />
          Jam Kerja & Tata Cara Pakaian
        </CardTitle>
        <CardDescription>Ketentuan harian selama menjalani magang (Senin – Jumat).</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {/* Jam kerja */}
        <div className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold">Jam Kerja</h3>
          <dl className="flex flex-col gap-2 text-sm">
            {JAM_KERJA.map((item) => (
              <div
                key={item.hari}
                className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2"
              >
                <dt className="text-muted-foreground">{item.hari}</dt>
                <dd className="font-medium">{item.jam}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Tata cara pakaian */}
        <div className="flex flex-col gap-2.5">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Shirt className="size-4 text-muted-foreground" />
            Tata Cara Pakaian
          </h3>
          <ol className="flex flex-col gap-2.5 text-sm">
            {PAKAIAN.map((item, index) => (
              <li key={item.hari} className="flex items-start gap-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {index + 1}
                </span>
                <span>
                  <span className="font-medium">{item.hari}:</span> {item.aturan}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}

interface InternshipInfoCardProps {
  internship: InternshipResponse;
}

function InternshipInfoCard({ internship }: InternshipInfoCardProps) {
  const rows = [
    {
      icon: User,
      label: 'Nama',
      value: internship.internProfile?.user.fullName ?? '-',
    },
    {
      icon: GraduationCap,
      label: 'Institusi',
      value: internship.internProfile?.institution?.name ?? '-',
    },
    {
      icon: BookOpen,
      label: 'Jurusan',
      value: internship.internProfile?.major?.name ?? '-',
    },
    {
      icon: Building2,
      label: 'Departemen',
      value: internship.department?.name ?? '-',
    },
    {
      icon: MapPin,
      label: 'Penempatan',
      value: internship.officeLocation?.name ?? '-',
    },
    {
      icon: CalendarDays,
      label: 'Periode',
      value: `${formatDate(internship.actualStartDate)} – ${formatDate(internship.actualEndDate)}`,
    },
  ];

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {internship.status === 'PENDING' && (
        <Card className="border-primary/30 bg-primary/5 py-0">
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <IdCard className="size-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  Persiapan Hari Pertama Masuk Kantor
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  ID Card resmi Anda sudah dapat diunduh selama masa menunggu. Cetak dan bawa ID
                  Card sebagai bukti melapor diri pada tanggal masuk{' '}
                  <strong className="text-foreground">
                    {formatDate(internship.actualStartDate)}
                  </strong>
                  .
                </p>
              </div>
            </div>
            <Button
              asChild
              size="sm"
              className="w-full min-h-10 pointer-coarse:min-h-11 shrink-0 gap-1.5 sm:w-auto"
            >
              <Link href="/intern/id-card">
                <IdCard className="size-4" />
                Unduh ID Card
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Ringkasan informasi magang */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpenCheck className="size-4 shrink-0 text-primary" />
              Informasi Magang
            </CardTitle>
            <CardDescription>Periksa data diri dan ketentuan magang.</CardDescription>
          </div>
          <Badge className="w-fit shrink-0">{getInternshipStatusLabel(internship.status)}</Badge>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-3.5 rounded-xl border bg-muted/30 p-3.5 text-sm @xl/main:grid-cols-2 sm:p-4">
            {rows.map((row) => (
              <div key={row.label} className="flex min-w-0 items-start gap-2.5">
                <row.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">{row.label}</dt>
                  <dd className="min-w-0 break-words font-medium text-foreground">{row.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {/* Sibling cards — tidak lagi Card-in-Card yang memangkas 40% lebar layar mobile */}
      <div className="grid grid-cols-1 gap-4 @2xl/main:grid-cols-2">
        <SupervisorInfoCard internship={internship} />
        <WorkInfoCard />
      </div>

      {/* Tata tertib */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tata Tertib Magang</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-2.5 text-sm">
            {TATA_TERTIB.map((rule, index) => (
              <li key={rule} className="flex items-start gap-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {index + 1}
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}

export function OnboardingSection({ state, onRetry }: OnboardingSectionProps) {
  const { internship } = state;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Informasi Magang</h1>
        <p className="text-sm text-muted-foreground">
          Lihat detail informasi dan tata tertib magang Anda.
        </p>
      </header>

      {state.isPending ? (
        <OnboardingLoading />
      ) : state.isError ? (
        <OnboardingError message={state.errorMessage} onRetry={onRetry} />
      ) : !internship ? (
        <NoInternshipCard />
      ) : (
        <InternshipInfoCard internship={internship} />
      )}
    </section>
  );
}
