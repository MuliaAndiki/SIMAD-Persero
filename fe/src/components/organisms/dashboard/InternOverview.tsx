import {
  Award,
  Bell,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Lock,
  MapPin,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { CertificateStatusTracker } from "@/components/organisms/certificate/CertificateStatusTracker";
import type { InternDashboardResponse } from "@/types/api/dashboard.types";
import {
  getAttendanceStatusLabel as attendanceStatusLabel,
  getInternshipStatusLabel as internshipStatusLabel,
} from "@/utils/status-labels";
import { formatDate, formatTime } from "@/utils/string.format";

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
    hasSkills: boolean;
    skillsCount: number;
    canApply: boolean;
  };
}) {
  const canApply = prerequisites?.canApply ?? false;
  const hasInternProfile = prerequisites?.hasInternProfile ?? false;
  const hasSkills = prerequisites?.hasSkills ?? false;
  const profileCtaUrl = hasInternProfile
    ? "/intern/profile/intern#skills"
    : "/intern/profile/intern";
  return (
    <div className="flex flex-col gap-6">
      {/* 4-Step Certificate Status Tracker (if internship exists) */}
      {data.internship && (
        <CertificateStatusTracker
          internshipStatus={data.internship.status}
          certificateNumber={data.certificate?.certificateNumber}
          generatedAt={data.certificate?.generatedAt}
          hasCertificate={!!data.certificate}
        />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Magang aktif */}
        <Card>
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
                    {data.internship.officeLocation?.name ??
                      "Belum ada penempatan"}
                  </span>
                  <span className="text-muted-foreground">
                    Bidang: {data.internship.department?.name ?? "-"}
                  </span>
                  <span className="text-muted-foreground">
                    Periode: {formatDate(data.internship.actualStartDate)} –{" "}
                    {formatDate(data.internship.actualEndDate)}
                  </span>
                </div>
                {data.internship.status === "PENDING" && (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                    <p className="text-sm text-foreground">
                      Status magang Anda masih <strong>Menunggu</strong>. Menu
                      Absensi dan Riwayat akan <strong>otomatis terbuka</strong>{" "}
                      pada tanggal masuk{" "}
                      <strong>
                        {formatDate(data.internship.actualStartDate)}
                      </strong>
                      .
                    </p>
                    <Button asChild size="sm" className="w-fit">
                      <Link href="/intern/onboarding">Baca Orientasi</Link>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-muted-foreground">
                    Anda belum memiliki pengajuan magang yang disetujui. Ikuti
                    tata cara pengajuan magang berikut agar menu Absensi &
                    Riwayat aktif:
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
                        Lengkapi <strong>Profil Magang</strong> melalui menu{" "}
                        <strong>Profil Magang</strong> di sidebar.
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
                        Tambahkan minimal{" "}
                        <strong>1 Keterampilan (Skill)</strong> di halaman{" "}
                        <strong>Profil Magang</strong> untuk membuka menu{" "}
                        <strong>Pengajuan</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        3
                      </span>
                      <span>
                        Isi tanggal mulai & selesai magang serta motivasi Anda.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        4
                      </span>
                      <span>
                        Unggah surat pengantar{" "}
                        <strong>(PDF, maks. 5 MB)</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        5
                      </span>
                      <span>
                        Klik <strong>Kirim Pengajuan</strong> lalu tunggu
                        persetujuan HR.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        6
                      </span>
                      <span>
                        Setelah disetujui, <strong>Absensi</strong> &{" "}
                        <strong>Riwayat</strong> akan aktif otomatis.
                      </span>
                    </li>
                  </ol>
                </div>
                {canApply ? (
                  <Button asChild size="sm" className="w-fit">
                    <Link href="/intern/application">
                      Ajukan Magang Sekarang
                    </Link>
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" className="w-fit">
                      <Link href={profileCtaUrl}>
                        {hasInternProfile
                          ? "Tambah Keterampilan Sekarang"
                          : "Lengkapi Profil Magang & Skill"}
                      </Link>
                    </Button>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Lock className="size-3.5 text-amber-500" />
                      Pengajuan terkunci (
                      {(hasInternProfile ? 1 : 0) + (hasSkills ? 1 : 0)}/2)
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Absensi hari ini */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="size-4 text-primary" />
              Absensi Hari Ini
            </CardTitle>
            <CardDescription>
              {formatDate(data.todayAttendance?.attendanceDate ?? null)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.todayAttendance ? (
              <div className="flex flex-col gap-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Masuk</span>
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    {formatTime(data.todayAttendance.checkInAt)}
                    <Badge variant="secondary">
                      {attendanceStatusLabel(
                        data.todayAttendance.checkInStatus,
                      )}
                    </Badge>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Pulang</span>
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    {formatTime(data.todayAttendance.checkOutAt)}
                    <Badge variant="secondary">
                      {attendanceStatusLabel(
                        data.todayAttendance.checkOutStatus,
                      )}
                    </Badge>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="text-muted-foreground">Status</span>
                  <Badge>
                    {attendanceStatusLabel(
                      data.todayAttendance.attendanceStatus,
                    )}
                  </Badge>
                </div>
              </div>
            ) : data.internship?.status === "PENDING" ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <Lock className="mt-0.5 size-4 shrink-0" />
                <p className="leading-relaxed">
                  Absensi dan riwayat belum dapat diakses selama status magang
                  masih <strong>PENDING</strong>. Anda akan otomatis bisa absen
                  mulai tanggal masuk{" "}
                  <strong>{formatDate(data.internship.actualStartDate)}</strong>
                  .
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Belum ada absensi hari ini.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Notifikasi */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="size-4 text-primary" />
              Notifikasi
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.notifications.length > 0 ? (
              <ul className="flex flex-col divide-y divide-border">
                {data.notifications.slice(0, 5).map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {item.title}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {item.message}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Tidak ada notifikasi.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Sertifikat */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="size-4 text-primary" />
              Sertifikat
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.certificate ? (
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {data.certificate.certificateNumber}
                  </span>
                  <Badge variant="default" className="bg-emerald-600">
                    Terbit
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  Diterbitkan {formatDate(data.certificate.generatedAt)}
                </span>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="w-fit mt-2 text-xs"
                >
                  <Link href="/intern/certificate">
                    Buka Halaman Sertifikat
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">
                  Belum ada sertifikat.
                </p>
                <p className="text-xs text-muted-foreground">
                  Sertifikat akan otomatis diproses setelah evaluasi magang
                  selesai disetujui.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
