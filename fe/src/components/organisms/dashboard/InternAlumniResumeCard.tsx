'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import type { InternDashboardResponse } from '@/types/api/dashboard.types';
import { formatInternshipDuration, formatShortDateId } from '@/utils/archive-duration';
import { buildPublicVerifyPath } from '@/utils/certificate-retention';
import {
  Archive,
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  QrCode,
  UserCheck,
} from 'lucide-react';
import Link from 'next/link';

export interface InternAlumniResumeCardProps {
  data: InternDashboardResponse;
  userName?: string;
}

const SCORE_ITEMS = [
  { key: 'disciplineScore', label: 'Disiplin' },
  { key: 'responsibilityScore', label: 'Tanggung Jawab' },
  { key: 'teamworkScore', label: 'Kerja Sama' },
  { key: 'communicationScore', label: 'Komunikasi' },
  { key: 'technicalScore', label: 'Teknis' },
  { key: 'initiativeScore', label: 'Inisiatif' },
] as const;

/**
 * Tampilan khusus peserta magang yang akunnya telah masuk mode Arsip Alumni (Read-Only).
 * Merangkum identitas kampus, durasi magang, pembimbing, nilai akhir 6 aspek,
 * ringkasan kehadiran terkompresi, serta akses ke Sertifikat & Verifikasi QR.
 */
export function InternAlumniResumeCard({ data, userName }: InternAlumniResumeCardProps) {
  const internship = data.internship;
  const resume = data.alumniResume ?? null;
  const attendance = resume?.attendanceSummary ?? internship?.archivedAttendanceSummary ?? null;
  const evaluation = resume?.evaluation ?? null;
  const certificate = data.certificate;

  const durationText = formatInternshipDuration(
    internship?.actualStartDate,
    internship?.actualEndDate,
    resume?.durationDays ?? attendance?.durationDays,
  );

  const periodText =
    internship?.actualStartDate || internship?.actualEndDate
      ? `${formatShortDateId(internship?.actualStartDate)} s.d. ${formatShortDateId(internship?.actualEndDate)}`
      : '-';

  return (
    <div className="flex flex-col gap-5">
      {/* Banner Status Arsip Alumni */}
      <Card className="gap-0 border-primary/20 bg-primary/5 py-0 shadow-xs">
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5 @3xl/main:flex-row @3xl/main:items-center @3xl/main:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Archive className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Mode Arsip Alumni (Read-Only)</Badge>
                {internship?.archivedAt ? (
                  <span className="text-xs text-muted-foreground">
                    Diarsipkan: {formatShortDateId(internship.archivedAt)}
                  </span>
                ) : null}
              </div>
              <p className="text-sm font-medium text-foreground">
                Resume Alumni Magang PLN {userName ? `atas nama ${userName}` : ''}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Log absensi harian dan lampiran lama telah diringkas otomatis untuk menjaga
                efisiensi penyimpanan. Riwayat kampus, pembimbing, nilai akhir, ringkasan kehadiran,
                serta verifikasi QR sertifikat tetap tersimpan permanen.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button asChild size="sm" className="min-h-10 pointer-coarse:min-h-11">
              <Link href="/intern/certificate">
                <Award className="mr-1.5 size-4" />
                Halaman Sertifikat
              </Link>
            </Button>
            {certificate?.verificationToken ? (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="min-h-10 pointer-coarse:min-h-11 bg-background"
              >
                <Link
                  href={buildPublicVerifyPath(certificate.verificationToken, '/intern/dashboard')}
                >
                  <QrCode className="mr-1.5 size-4" />
                  Verifikasi QR
                </Link>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Grid Informasi Resume Alumni */}
      <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-2">
        {/* Identitas Akademik & Penempatan */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="size-4 text-primary" />
              Identitas Akademik & Penempatan
            </CardTitle>
            <CardDescription>Data asal kampus/sekolah dan unit penempatan magang</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Kampus / Sekolah</span>
              <span className="text-right font-medium text-foreground">
                {resume?.institutionName ?? '-'}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Jurusan / Prodi</span>
              <span className="text-right font-medium text-foreground">
                {resume?.majorName ?? '-'}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">NIM / NIS</span>
              <span className="text-right font-medium tabular-nums text-foreground">
                {resume?.studentNumber ?? '-'}
              </span>
            </div>
            <div className="border-t border-border pt-3 flex items-start justify-between gap-3">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Building2 className="size-3.5" />
                Unit / Departemen
              </span>
              <span className="text-right font-medium text-foreground">
                {internship?.department?.name ?? '-'}
                {internship?.officeLocation?.name ? ` (${internship.officeLocation.name})` : ''}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <CalendarDays className="size-3.5" />
                Periode Magang
              </span>
              <span className="text-right font-medium text-foreground">{periodText}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Durasi</span>
              <span className="text-right font-medium text-foreground">{durationText}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <UserCheck className="size-3.5" />
                Mentor Pembimbing
              </span>
              <span className="text-right font-medium text-foreground">
                {resume?.mentorName ?? '-'}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Evaluasi & Nilai Akhir */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="size-4 text-primary" />
              Hasil Penilaian Magang
            </CardTitle>
            <CardDescription>Nilai akhir dan rincian 6 aspek kompetensi alumni</CardDescription>
          </CardHeader>
          <CardContent>
            {evaluation ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3.5">
                  <div>
                    <p className="text-xs text-muted-foreground">Nilai Akhir</p>
                    <p className="text-2xl font-bold tabular-nums text-foreground">
                      {evaluation.finalScore.toFixed(1)}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge className="text-sm font-semibold">Grade {evaluation.grade ?? '-'}</Badge>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {evaluation.gradePredicate}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs @lg/main:grid-cols-3">
                  {SCORE_ITEMS.map((item) => (
                    <div
                      key={item.key}
                      className="flex flex-col gap-0.5 rounded-lg border border-border/70 p-2.5"
                    >
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {evaluation[item.key]}
                      </span>
                    </div>
                  ))}
                </div>

                {evaluation.comments ? (
                  <p className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
                    <strong className="text-foreground">Catatan Mentor:</strong>{' '}
                    {evaluation.comments}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Data evaluasi akhir tidak tersedia pada arsip ini.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Ringkasan Kehadiran Terkompresi */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="size-4 text-primary" />
              Ringkasan Kehadiran (Arsip)
            </CardTitle>
            <CardDescription>
              Rekap angka akhir setelah log presensi harian diringkas
            </CardDescription>
          </CardHeader>
          <CardContent>
            {attendance ? (
              <div className="grid grid-cols-2 gap-2.5 text-sm @lg/main:grid-cols-3">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Tingkat Kehadiran</p>
                  <p className="text-lg font-bold tabular-nums text-primary">
                    {attendance.attendanceRatePercent}%
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Total Hari Kerja</p>
                  <p className="text-lg font-bold tabular-nums text-foreground">
                    {attendance.totalWorkdays}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Hadir Tepat Waktu</p>
                  <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {attendance.presentCount}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Terlambat</p>
                  <p className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {attendance.lateCount}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Tidak Hadir</p>
                  <p className="text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    {attendance.absentCount}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Izin / Invalid</p>
                  <p className="text-lg font-bold tabular-nums text-foreground">
                    {attendance.invalidCount}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Ringkasan kehadiran belum tersedia.</p>
            )}
          </CardContent>
        </Card>

        {/* Sertifikat & Status Verifikasi QR */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4 text-primary" />
              Sertifikat & Kode QR Permanen
            </CardTitle>
            <CardDescription>
              Nomor sertifikat dan tautan verifikasi keaslian berbasis QR Code
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {certificate ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">Nomor Sertifikat</span>
                  <span className="font-mono text-xs font-semibold break-all text-right text-foreground">
                    {certificate.certificateNumber}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">Tanggal Terbit</span>
                  <span className="font-medium text-foreground">
                    {formatShortDateId(certificate.generatedAt)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">Status PDF R2</span>
                  <Badge
                    variant={certificate.hasActiveFile ? 'default' : 'outline'}
                    className="whitespace-normal text-left"
                  >
                    {certificate.hasActiveFile
                      ? 'File PDF Masih Tersedia'
                      : 'PDF Kedaluwarsa · QR Tetap Valid'}
                  </Badge>
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-10 pointer-coarse:min-h-11"
                  >
                    <Link href="/intern/certificate">Detail Sertifikat</Link>
                  </Button>
                  {certificate.verificationToken ? (
                    <Button asChild size="sm" className="min-h-10 pointer-coarse:min-h-11">
                      <Link
                        href={buildPublicVerifyPath(
                          certificate.verificationToken,
                          '/intern/dashboard',
                        )}
                      >
                        Buka Verifikasi QR
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Sertifikat belum diterbitkan sebelum masa magang diarsipkan.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
