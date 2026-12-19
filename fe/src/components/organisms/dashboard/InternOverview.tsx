import {
  AlertCircle,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  IdCard,
  Lock,
  MapPin,
} from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { CertificateStatusTracker } from '@/components/organisms/certificate/CertificateStatusTracker';
import { InternAttendanceChart } from '@/components/organisms/dashboard/InternAttendanceChart';
import type { InternDashboardResponse } from '@/types/api/dashboard.types';
import {
  getAttendanceStatusLabel as attendanceStatusLabel,
  getInternshipStatusLabel as internshipStatusLabel,
} from '@/utils/status-labels';
import { formatDate, formatTime } from '@/utils/string.format';

/**
 * InternOverview — ringkasan dashboard peserta magang (GET /dashboard/intern).
 * Presentasi murni; data disuplai oleh section/container.
 */
export function InternOverview({
  data,
  prerequisites,
}: {
  data: InternDashboardResponse;
  prerequisites?: {
    hasInternProfile: boolean;
    needsInstitutionReselection?: boolean;
    hasSkills: boolean;
    skillsCount: number;
    canApply: boolean;
  };
}) {
  const canApply = prerequisites?.canApply ?? false;
  const hasInternProfile = prerequisites?.hasInternProfile ?? false;
  const needsInstitutionReselection = prerequisites?.needsInstitutionReselection ?? false;
  const hasSkills = prerequisites?.hasSkills ?? false;
  const profileCtaUrl = hasInternProfile
    ? '/intern/profile/intern#skills'
    : '/intern/profile/intern';
  const isCertificateStage = Boolean(
    data.certificate ||
      data.internship?.status === 'COMPLETED' ||
      data.internship?.status === 'EVALUATED',
  );
  const showActiveAttendanceFirst = Boolean(
    data.internship && data.internship.status !== 'PENDING' && !isCertificateStage,
  );

  return (
    <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
      {needsInstitutionReselection && (
        <div
          role="alert"
          className="order-first flex flex-col justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-semibold text-foreground">
                Institusi Pendidikan Perlu Dipilih Ulang
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Institusi pendidikan yang sebelumnya Anda pilih sudah dihapus atau tidak lagi
                tersedia di sistem. Silakan pilih ulang SMK atau Universitas Anda di Profil Magang.
              </p>
            </div>
          </div>
          <Button
            asChild
            size="sm"
            className="w-full min-h-10 pointer-coarse:min-h-11 shrink-0 sm:w-fit"
          >
            <Link href="/intern/profile/intern">Pilih Ulang Institusi Pendidikan</Link>
          </Button>
        </div>
      )}

      {/* 4-Step Certificate Status Tracker (diprioritaskan di atas saat fase selesai/sertifikat) */}
      {data.internship && (
        <div className={`min-w-0 ${isCertificateStage ? 'order-1' : 'order-3 @2xl/main:order-1'}`}>
          <CertificateStatusTracker
            internshipStatus={data.internship.status}
            certificateNumber={data.certificate?.certificateNumber}
            verificationToken={data.certificate?.verificationToken}
            generatedAt={data.certificate?.generatedAt}
            fileExpiresAt={data.certificate?.fileExpiresAt}
            fileDeletedAt={data.certificate?.fileDeletedAt}
            hasActiveFile={data.certificate?.hasActiveFile}
            hasCertificate={!!data.certificate}
          />
        </div>
      )}

      {/* Statistik Kehadiran Magang (Area Chart - Gradient 6 Seri) */}
      <div className="min-w-0 order-2">
        <InternAttendanceChart
          data={data.attendanceChart ?? []}
          internshipStatus={data.internship?.status}
          internshipStart={data.internship?.actualStartDate}
          internshipEnd={data.internship?.actualEndDate}
        />
      </div>

      <div
        className={`grid grid-cols-1 gap-4 @2xl/main:grid-cols-2 ${
          isCertificateStage ? 'order-3' : 'order-1 @2xl/main:order-3'
        }`}
      >
        {/* Magang aktif */}
        <Card className={showActiveAttendanceFirst ? 'order-2 @2xl/main:order-1' : undefined}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="size-4 text-primary" />
              Magang Aktif
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.internship ? (
              <div className="flex flex-col gap-3">
                <div>
                  <Badge>{internshipStatusLabel(data.internship.status)}</Badge>
                </div>
                <div className="flex flex-col gap-1 text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="size-4 shrink-0" />
                    {data.internship.officeLocation?.name ?? 'Belum ada penempatan'}
                  </span>
                  <span className="text-muted-foreground">
                    Bidang: {data.internship.department?.name ?? '-'}
                  </span>
                  <span className="text-muted-foreground">
                    Periode: {formatDate(data.internship.actualStartDate)} –{' '}
                    {formatDate(data.internship.actualEndDate)}
                  </span>
                </div>
                {data.internship.status === 'PENDING' && (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
                    <p className="text-sm leading-relaxed text-foreground">
                      Status magang Anda masih <strong>Menunggu</strong>. Menu Absensi dan Riwayat
                      akan <strong>otomatis terbuka</strong> pada tanggal masuk{' '}
                      <strong>{formatDate(data.internship.actualStartDate)}</strong>. Selama masa
                      menunggu, Anda sudah dapat mengunduh <strong>ID Card</strong> untuk dibawa
                      sebagai bukti masuk di hari pertama.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                      <Button
                        asChild
                        size="sm"
                        className="w-full min-h-10 pointer-coarse:min-h-11 gap-1.5 sm:w-fit"
                      >
                        <Link href="/intern/id-card">
                          <IdCard className="size-4" />
                          Siapkan ID Card
                        </Link>
                      </Button>
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="w-full min-h-10 pointer-coarse:min-h-11 bg-background sm:w-fit"
                      >
                        <Link href="/intern/onboarding">Baca Orientasi</Link>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-muted-foreground">
                    Anda belum memiliki pengajuan magang yang disetujui. Ikuti tata cara pengajuan
                    magang berikut agar menu Absensi & Riwayat aktif:
                  </p>
                  <ol className="flex flex-col gap-2.5 text-sm">
                    <li className="flex items-start gap-2">
                      {hasInternProfile ? (
                        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
                      ) : (
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                          1
                        </span>
                      )}
                      <span>
                        {needsInstitutionReselection ? (
                          <>
                            <strong>Pilih ulang Institusi Pendidikan</strong> dan jurusan di menu{' '}
                            <strong>Profil Magang</strong>.
                          </>
                        ) : (
                          <>
                            Lengkapi <strong>Profil Magang</strong> melalui menu{' '}
                            <strong>Profil Magang</strong>.
                          </>
                        )}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      {hasSkills ? (
                        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
                      ) : (
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                          2
                        </span>
                      )}
                      <span>
                        Tambahkan minimal <strong>1 Keterampilan (Skill)</strong> di halaman{' '}
                        <strong>Profil Magang</strong> untuk membuka menu <strong>Pengajuan</strong>
                        .
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        3
                      </span>
                      <span>Isi tanggal mulai & selesai magang serta motivasi Anda.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        4
                      </span>
                      <span>
                        Unggah surat pengantar <strong>(PDF, maks. 1 MB)</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        5
                      </span>
                      <span>
                        Klik <strong>Kirim Pengajuan</strong> lalu tunggu persetujuan HR.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        6
                      </span>
                      <span>
                        Setelah disetujui, <strong>Absensi</strong> & <strong>Riwayat</strong> akan
                        aktif otomatis.
                      </span>
                    </li>
                  </ol>
                </div>
                {canApply ? (
                  <Button asChild size="sm" className="w-fit">
                    <Link href="/intern/application">Ajukan Magang Sekarang</Link>
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" className="w-fit">
                      <Link href={profileCtaUrl}>
                        {needsInstitutionReselection
                          ? 'Pilih Ulang Institusi Pendidikan'
                          : hasInternProfile
                            ? 'Tambah Keterampilan Sekarang'
                            : 'Lengkapi Profil Magang & Skill'}
                      </Link>
                    </Button>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Lock className="size-3.5 text-amber-500" />
                      Pengajuan terkunci ({(hasInternProfile ? 1 : 0) + (hasSkills ? 1 : 0)}/2)
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Absensi hari ini */}
        <Card className={showActiveAttendanceFirst ? 'order-1 @2xl/main:order-2' : undefined}>
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                <CalendarCheck className="size-4 text-primary" />
                Absensi Hari Ini
              </CardTitle>
              <CardDescription className="mt-1">
                {formatDate(data.todayAttendance?.attendanceDate ?? null)}
              </CardDescription>
            </div>
            {data.internship && data.internship.status === 'ACTIVE' && (
              <Button
                asChild
                size="sm"
                variant={data.todayAttendance?.checkInAt ? 'outline' : 'default'}
                className="min-h-9 shrink-0 text-xs pointer-coarse:min-h-11"
              >
                <Link href="/intern/attendance">
                  {!data.todayAttendance?.checkInAt
                    ? 'Check-in'
                    : !data.todayAttendance?.checkOutAt
                      ? 'Check-out'
                      : 'Detail'}
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {data.todayAttendance ? (
              <div className="flex flex-col gap-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Masuk</span>
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    {formatTime(data.todayAttendance.checkInAt)}
                    <Badge variant="secondary">
                      {attendanceStatusLabel(data.todayAttendance.checkInStatus)}
                    </Badge>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Pulang</span>
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    {formatTime(data.todayAttendance.checkOutAt)}
                    <Badge variant="secondary">
                      {attendanceStatusLabel(data.todayAttendance.checkOutStatus)}
                    </Badge>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="text-muted-foreground">Status</span>
                  <Badge>{attendanceStatusLabel(data.todayAttendance.attendanceStatus)}</Badge>
                </div>
              </div>
            ) : data.internship?.status === 'PENDING' ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <Lock className="mt-0.5 size-4 shrink-0" />
                <p className="leading-relaxed">
                  Absensi dan riwayat belum dapat diakses selama status magang masih{' '}
                  <strong>PENDING</strong>. Anda akan otomatis bisa absen mulai tanggal masuk{' '}
                  <strong>{formatDate(data.internship.actualStartDate)}</strong>.
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada absensi hari ini.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
