'use client';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { AcademicNote, ScribbleUnderline } from '@/components/page/landing/primitives';
import type { CertificateVerifyResponse } from '@/types/api/certificate.types';
import { getCertificateRetentionState } from '@/utils/certificate-retention';
import {
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  Check,
  Copy,
  FileArchive,
  GraduationCap,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import type { FormEvent, ReactNode, RefObject } from 'react';

export interface VerifyCertificateSectionState {
  inputCode: string;
  activeCode: string;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  verifyData: CertificateVerifyResponse | null;
  qrVerifyUrl: string;
  copiedTarget: 'code' | 'link' | null;
  backHref?: string;
  backLabel?: string;
  isAuthenticated?: boolean;
}

export interface VerifyCertificateSectionService {
  onInputChange: (value: string) => void;
  onClear: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCopyCode: () => void;
  onCopyVerifyUrl: () => void;
  onRetry: () => void;
  onFocusSearch: () => void;
  onPrint: () => void;
}

export interface VerifyCertificateSectionProps {
  header?: ReactNode;
  footer?: ReactNode;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  state: VerifyCertificateSectionState;
  service: VerifyCertificateSectionService;
}

function formatDateId(value?: string | null): string {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
}

function VerifyLoadingSkeleton({ activeCode }: { activeCode: string }) {
  return (
    <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card p-5 shadow-xs sm:p-6">
      <PhantomSkeleton loading>
        <div className="space-y-5">
          <div className="flex items-center gap-3 border-b border-border/60 pb-4">
            <div className="size-10 shrink-0 rounded-xl bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-44 rounded bg-muted" />
              <div className="h-3.5 w-64 max-w-full rounded bg-muted" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_256px]">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="h-3 w-28 rounded bg-muted" />
                <div className="h-7 w-60 max-w-full rounded bg-muted" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="h-16 rounded-xl bg-muted" />
                <div className="h-16 rounded-xl bg-muted" />
                <div className="h-16 rounded-xl bg-muted" />
                <div className="h-16 rounded-xl bg-muted" />
              </div>
            </div>
            <div className="h-56 rounded-xl bg-muted" />
          </div>
        </div>
      </PhantomSkeleton>
      <p className="mt-4 text-center text-sm font-medium text-muted-foreground">
        Memeriksa keaslian kode{' '}
        <span className="font-mono font-bold break-all text-foreground">{activeCode}</span>...
      </p>
    </Card>
  );
}

/**
 * Presentational view untuk verifikasi sertifikat publik SIMAD.
 * Diselaraskan dengan token tema Parkinsans/globals.css serta halaman publik /home.
 */
export function VerifyCertificateSection({
  header,
  footer,
  searchInputRef,
  state,
  service,
}: VerifyCertificateSectionProps) {
  const { inputCode, activeCode, isPending, isFetching, isError, errorMessage, verifyData } = state;
  const backHref = state.backHref || '/home';
  const backLabel = state.backLabel || 'Beranda SIMAD';
  const isAuthenticated = Boolean(state.isAuthenticated);
  const cert = verifyData?.certificate ?? null;
  const retention = cert
    ? getCertificateRetentionState({
        hasActiveFile: cert.pdfAvailable,
        fileExpiresAt: cert.fileExpiresAt,
        fileDeletedAt: cert.fileDeletedAt,
        generatedAt: cert.issuedAt,
      })
    : null;

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-background text-foreground selection:bg-primary/20 selection:text-foreground">
      {header}

      <main id="main-content" className="relative flex-1 print:p-0">
        {/* Hero & Search Band */}
        <section
          aria-labelledby="verify-page-heading"
          className={`relative overflow-hidden border-b border-border/60 print:hidden ${
            activeCode
              ? 'pt-20 pb-6 sm:pt-24 sm:pb-8'
              : 'pt-24 pb-10 sm:pt-28 sm:pb-12 md:pt-32 md:pb-14'
          }`}
        >
          {/* Academic dot grid motif selaras dengan HeroSection */}
          <div className="pointer-events-none absolute inset-0 -z-10 select-none opacity-[0.035] dark:opacity-[0.06]">
            <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <title>Pola Latar SIMAD</title>
              <defs>
                <pattern
                  id="verify-academic-grid"
                  width="32"
                  height="32"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="2" cy="2" r="1.5" fill="currentColor" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#verify-academic-grid)" />
            </svg>
          </div>

          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            {activeCode ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={backHref}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-primary pointer-coarse:min-h-11 sm:text-sm"
                  >
                    <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                    <span>{backLabel}</span>
                  </Link>
                  <AcademicNote variant="outline">
                    {isAuthenticated ? 'Sesi Aktif · PLN' : 'Portal Publik PLN'}
                  </AcademicNote>
                </div>
                <h1
                  id="verify-page-heading"
                  className="text-xl font-bold tracking-tight text-foreground sm:text-3xl"
                >
                  Hasil Verifikasi{' '}
                  <span className="relative inline-block">
                    <span className="relative z-10 text-primary">Sertifikat Magang</span>
                    <ScribbleUnderline
                      colorClassName="text-warning"
                      className="absolute right-0 -bottom-1.5 left-0 h-3 w-full"
                      strokeWidth={3.4}
                      triggerOnScroll={false}
                    />
                  </span>
                </h1>
              </div>
            ) : (
              <div className="max-w-3xl space-y-3 sm:space-y-4">
                {isAuthenticated && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={backHref}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-primary pointer-coarse:min-h-11 sm:text-sm"
                    >
                      <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                      <span>{backLabel}</span>
                    </Link>
                    <AcademicNote variant="outline">Sesi Aktif · PLN</AcademicNote>
                  </div>
                )}
                <h1
                  id="verify-page-heading"
                  className="text-3xl font-bold leading-[1.15] tracking-tight text-foreground sm:text-4xl md:text-5xl"
                >
                  Verifikasi Keaslian{' '}
                  <span className="relative inline-block">
                    <span className="relative z-10 text-primary">Sertifikat Magang</span>
                    <ScribbleUnderline
                      colorClassName="text-warning"
                      className="absolute right-0 -bottom-1.5 left-0 h-3.5 w-full sm:-bottom-2 sm:h-4"
                      strokeWidth={3.6}
                      triggerOnScroll={false}
                    />
                  </span>
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Periksa keabsahan sertifikat elektronik peserta magang PT PLN (Persero) secara
                  langsung melalui QR Code atau kode pribadi yang tercantum pada dokumen.
                </p>
              </div>
            )}

            {/* Lookup Form Card */}
            <Card className="mt-5 gap-0 rounded-2xl border-border bg-card p-4 shadow-xs sm:mt-6 sm:p-5">
              <form onSubmit={service.onSubmit} className="space-y-2.5">
                <label
                  htmlFor="certificate-verify-input"
                  className="block text-sm font-semibold text-foreground"
                >
                  Kode Pribadi Sertifikat atau Nomor Sertifikat
                </label>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
                  <div className="relative min-w-0 flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      ref={searchInputRef}
                      id="certificate-verify-input"
                      value={inputCode}
                      onChange={(e) => service.onInputChange(e.target.value)}
                      placeholder="Contoh: SIMAD-AB23-CD45 atau SIMAD/PLN/2026/0001"
                      autoComplete="off"
                      spellCheck={false}
                      className="min-h-11 bg-background pr-12 pl-10 font-mono text-sm sm:text-base"
                    />
                    {inputCode.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={service.onClear}
                        aria-label="Hapus kode verifikasi"
                        className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <Button
                    type="submit"
                    disabled={!inputCode.trim() || isFetching}
                    className="min-h-11 shrink-0 gap-2 rounded-xl px-6 font-semibold shadow-xs sm:w-auto"
                  >
                    <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                    <span>{isFetching ? 'Memeriksa...' : 'Verifikasi Sertifikat'}</span>
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Pindai QR Code pada pojok sertifikat PDF atau masukkan kode pribadi seperti{' '}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold text-foreground">
                    SIMAD-XXXX-XXXX
                  </code>{' '}
                  untuk melihat status pengesahan resmi.
                </p>
              </form>
            </Card>
          </div>
        </section>

        {/* Verification Results & States */}
        <section
          aria-label="Status Verifikasi"
          aria-live="polite"
          className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 print:max-w-none print:p-0"
        >
          {/* State 1: Empty / Index Guide */}
          {!activeCode && (
            <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <QrCode className="size-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      01
                    </span>
                  </div>
                  <h2 className="mb-2 text-base font-bold text-foreground sm:text-lg">
                    Cara Memverifikasi Dokumen
                  </h2>
                  <ol className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                    <li>
                      1. Pindai QR Code pada dokumen PDF menggunakan kamera ponsel untuk membuka
                      halaman verifikasi ini secara otomatis.
                    </li>
                    <li>
                      2. Atau salin kode pribadi sertifikat maupun nomor surat ke kolom pencarian di
                      atas.
                    </li>
                  </ol>
                </div>
                <div className="border-t border-border/60 pt-3.5 text-xs text-muted-foreground">
                  Terbuka untuk instansi pendidikan, pembimbing, dan rekruter.
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/20 bg-secondary/40 p-5 shadow-xs sm:p-6">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <ShieldCheck className="size-5" aria-hidden="true" />
                    </div>
                    <AcademicNote variant="sticky">Arsip Permanen</AcademicNote>
                  </div>
                  <h2 className="mb-2 text-base font-bold text-foreground sm:text-lg">
                    Pengesahan QR Elektronik Resmi
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Setiap sertifikat SIMAD disahkan dengan QR Code unik tanpa tanda tangan basah.
                    Catatan keaslian tetap aktif permanen di sistem meskipun salinan PDF sementara
                    di Cloudflare R2 telah berakhir setelah 15 hari.
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-3.5 text-xs">
                  <span className="text-muted-foreground">Validasi Catatan</span>
                  <span className="font-semibold text-primary">Aktif Permanen</span>
                </div>
              </div>
            </div>
          )}

          {/* State 2: Loading */}
          {activeCode && isPending && <VerifyLoadingSkeleton activeCode={activeCode} />}

          {/* State 3: Server / Network Error */}
          {activeCode && !isPending && isError && (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 sm:p-6">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-start gap-3">
                  <ShieldAlert
                    className="mt-0.5 size-6 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-base font-bold text-foreground sm:text-lg">
                      Gagal Menghubungi Server Verifikasi
                    </h2>
                    <p className="break-words text-sm text-muted-foreground">
                      {errorMessage || 'Terjadi kendala saat memeriksa sertifikat.'}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={service.onRetry}
                  className="min-h-11 shrink-0 gap-1.5 bg-background text-foreground"
                >
                  <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </Button>
              </div>
            </div>
          )}

          {/* State 4: Invalid / Not Found */}
          {activeCode && !isPending && !isError && verifyData && (!verifyData.valid || !cert) && (
            <Card className="gap-0 rounded-2xl border-destructive/30 bg-card p-5 shadow-xs sm:p-7">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                    <ShieldAlert className="size-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="destructive">Tidak Terverifikasi</Badge>
                      <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs break-all text-muted-foreground">
                        {activeCode}
                      </code>
                    </div>
                    <h2 className="text-lg font-bold text-foreground sm:text-xl">
                      Sertifikat Tidak Ditemukan atau Belum Resmi Terbit
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {verifyData.message ||
                        'Pastikan kode pribadi sertifikat atau nomor sertifikat sudah dimasukkan dengan benar.'}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={service.onFocusSearch}
                  className="min-h-11 shrink-0"
                >
                  Cari Kode Lain
                </Button>
              </div>
            </Card>
          )}

          {/* State 5: Verified Certificate Dossier */}
          {activeCode && !isPending && !isError && verifyData?.valid && cert && (
            <Card className="gap-0 overflow-hidden rounded-2xl border-2 border-primary/20 bg-card py-0 shadow-enhanced print:border print:border-slate-300 print:shadow-none">
              {/* Official Verification Status Banner */}
              <div className="border-b border-success/25 bg-success/10 px-5 py-4 dark:bg-success/15 sm:px-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success text-success-foreground">
                      <ShieldCheck className="size-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-success text-success-foreground hover:bg-success">
                          Sertifikat Asli &amp; Sah
                        </Badge>
                        <AcademicNote variant="sticky">Pengesahan QR Resmi</AcademicNote>
                      </div>
                      <p className="break-words text-sm font-medium text-foreground">
                        {verifyData.message}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={service.onPrint}
                    className="min-h-10 shrink-0 gap-1.5 bg-background text-foreground print:hidden pointer-coarse:min-h-11 sm:min-h-9"
                  >
                    <Printer className="size-4 shrink-0" aria-hidden="true" />
                    <span>Cetak Bukti</span>
                  </Button>
                </div>
              </div>

              {/* Main Verification Content */}
              <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_256px]">
                {/* Left Column: Recipient Spotlight & Metadata */}
                <div className="min-w-0 space-y-5">
                  <div className="border-b border-border/70 pb-4">
                    <p className="text-xs font-medium text-muted-foreground">Penerima Sertifikat</p>
                    <h2 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      {cert.recipientName}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      NIM / NISN:{' '}
                      <span className="font-mono font-semibold text-foreground">
                        {cert.studentNumber}
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-2">
                    <div className="min-w-0 space-y-1">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Award className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        Nomor Sertifikat
                      </span>
                      <p className="font-mono text-sm font-semibold break-all text-foreground">
                        {cert.certificateNumber || '-'}
                      </p>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <QrCode className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        Kode Pribadi Sertifikat
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 font-mono text-sm font-bold break-all text-primary">
                          {cert.verificationCode || '-'}
                        </p>
                        {cert.verificationCode && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={service.onCopyCode}
                            className="h-auto min-h-9 bg-background px-2.5 py-1.5 text-xs print:hidden pointer-coarse:min-h-11 pointer-coarse:px-3"
                          >
                            {state.copiedTarget === 'code' ? (
                              <>
                                <Check
                                  className="mr-1 size-3.5 shrink-0 text-success"
                                  aria-hidden="true"
                                />
                                Disalin
                              </>
                            ) : (
                              <>
                                <Copy className="mr-1 size-3.5 shrink-0" aria-hidden="true" />
                                Salin
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <GraduationCap
                          className="size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        Institusi / Program Studi
                      </span>
                      <p className="break-words text-sm font-semibold text-foreground">
                        {cert.institutionName}
                      </p>
                      <p className="break-words text-xs text-muted-foreground">{cert.majorName}</p>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Building2 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        Unit &amp; Bidang Penempatan
                      </span>
                      <p className="break-words text-sm font-semibold text-foreground">
                        {cert.unitName || cert.officeLocation}
                      </p>
                      <p className="break-words text-xs text-muted-foreground">{cert.department}</p>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Calendar className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        Periode &amp; Tanggal Terbit
                      </span>
                      <p className="text-sm font-semibold text-foreground">
                        {formatDateId(cert.period.startDate)} s.d.{' '}
                        {formatDateId(cert.period.endDate)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Diterbitkan: {formatDateId(cert.issuedAt)}
                      </p>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <UserCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        Pejabat Pengesah (QR Elektronik)
                      </span>
                      <p className="break-words text-sm font-semibold text-foreground">
                        {cert.signerName}
                      </p>
                      <p className="break-words text-xs text-muted-foreground">{cert.signerRole}</p>
                    </div>
                  </div>

                  {cert.evaluation && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-secondary/60 px-4 py-3">
                      <span className="text-xs font-semibold text-foreground">
                        Hasil Evaluasi Akhir Magang
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-primary tabular-nums text-primary-foreground hover:bg-primary">
                          Nilai: {cert.evaluation.finalScore.toFixed(1)}
                        </Badge>
                        {cert.evaluation.grade && (
                          <Badge
                            variant="outline"
                            className="border-primary/30 bg-background text-foreground"
                          >
                            Grade {cert.evaluation.grade}
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Scannable White QR Box & Share Link */}
                <aside
                  aria-label="Panel QR Pengesahan Sertifikat"
                  className="flex min-w-0 flex-col items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-5 text-center"
                >
                  <div className="flex w-full min-w-0 flex-col items-center">
                    <div className="rounded-xl border border-border bg-white p-3.5 shadow-2xs">
                      <QRCodeSVG
                        value={state.qrVerifyUrl}
                        size={140}
                        level="M"
                        includeMargin={false}
                        fgColor="#0f172a"
                        bgColor="#ffffff"
                      />
                    </div>
                    <p className="mt-3 text-xs font-semibold text-foreground">
                      QR Pengesahan Resmi
                    </p>
                    <p className="mt-1 w-full font-mono text-[11px] break-all text-muted-foreground">
                      {cert.verificationCode || '-'}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={service.onCopyVerifyUrl}
                    className="min-h-11 w-full gap-1.5 bg-background text-xs font-semibold print:hidden"
                  >
                    {state.copiedTarget === 'link' ? (
                      <>
                        <Check className="size-3.5 shrink-0 text-success" aria-hidden="true" />
                        <span>Tautan Disalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Salin Tautan Verifikasi</span>
                      </>
                    )}
                  </Button>
                </aside>
              </div>

              {/* Permanent Verification & R2 Retention Notice */}
              <div className="border-t border-border bg-muted/40 px-5 py-3.5 text-xs text-muted-foreground sm:px-6">
                <div className="flex min-w-0 items-start gap-2.5">
                  <FileArchive className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <p className="min-w-0 leading-relaxed break-words">
                    {cert.pdfAvailable
                      ? retention?.expiresAt
                        ? `Salinan file PDF sertifikat tersedia di penyimpanan sementara Cloudflare R2 hingga ${retention.expiryDateText} WIB (masa simpan 15 hari sejak terbit). Catatan verifikasi QR tetap sah secara permanen.`
                        : 'File PDF sertifikat masih tersedia di penyimpanan sementara Cloudflare R2 (masa simpan 15 hari sejak terbit). Catatan verifikasi QR tetap sah secara permanen.'
                      : 'Salinan file PDF di penyimpanan sementara Cloudflare R2 telah dibersihkan setelah batas retensi 15 hari, namun catatan pengesahan sertifikat dan verifikasi QR ini tetap sah dan aktif permanen.'}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </section>
      </main>

      {footer}
    </div>
  );
}
