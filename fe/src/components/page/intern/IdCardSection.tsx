"use client";

import { PhantomSkeleton } from "@/components/atoms/PhantomSkeleton";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { IdCardFlipPreview } from "@/components/organisms/id-card/IdCardFlipPreview";
import { InternRfidConnectionCard } from "@/components/organisms/id-card/InternRfidConnectionCard";
import type {
  IdCardPrintLayoutMode,
  MyIdCardResponse,
} from "@/types/api/id-card.types";
import {
  DEFAULT_ID_CARD_BACK_FIELDS,
  DEFAULT_ID_CARD_FRONT_FIELDS,
  type IdCardPreviewData,
  resolveIdCardMediaUrl,
} from "@/utils/id-card-layout";
import { formatDate } from "@/utils/string.format";
import {
  AlertTriangle,
  BookOpenCheck,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  IdCard,
  Info,
  Maximize2,
  Printer,
  RotateCcw,
  UserPen,
} from "lucide-react";
import Link from "next/link";
export interface IdCardSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  data?: MyIdCardResponse | null;
  isPreparingPreview?: boolean;
  isRefreshing?: boolean;
}

export interface IdCardSectionService {
  onOpenPreview: (layout: IdCardPrintLayoutMode) => void;
  onRetry?: () => void;
  onRefresh?: () => void;
}

export interface IdCardSectionProps {
  state: IdCardSectionState;
  service: IdCardSectionService;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Diterima (Menunggu Mulai)",
  ACTIVE: "Magang Aktif",
  COMPLETED: "Magang Selesai",
  CERTIFICATE_GENERATED: "Sertifikat Terbit",
  ARCHIVED: "Arsip Alumni",
};

const APPLICATION_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draf Pengajuan",
  SUBMITTED: "Menunggu Review HR",
  UNDER_REVIEW: "Sedang Ditinjau HR",
  RESUBMITTED: "Pengajuan Ulang",
  REJECTED: "Perlu Pengajuan Ulang",
};

function IdCardLoading() {
  return (
    <PhantomSkeleton loading>
      <div className="grid grid-cols-1 gap-4 sm:gap-6 @3xl/main:grid-cols-12">
        <Card className="@3xl/main:col-span-6 py-0">
          <CardContent className="p-4 sm:p-6 flex flex-col items-center gap-4">
            <div className="h-10 w-52 rounded-full bg-muted" />
            <div className="w-full max-w-[240px] sm:max-w-[300px] aspect-[55/85] rounded-xl bg-muted" />
          </CardContent>
        </Card>
        <Card className="@3xl/main:col-span-6 py-0">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <div className="h-6 w-1/2 rounded bg-muted" />
            <div className="h-24 rounded-lg bg-muted" />
            <div className="h-11 rounded-lg bg-muted" />
            <div className="h-11 rounded-lg bg-muted" />
          </CardContent>
        </Card>
      </div>
    </PhantomSkeleton>
  );
}

export function IdCardSection({ state, service }: IdCardSectionProps) {
  const data = state.data;

  const frontLayout = data?.setting.frontLayout?.length
    ? data.setting.frontLayout
    : DEFAULT_ID_CARD_FRONT_FIELDS;
  const backLayout =
    data?.setting.backLayout !== undefined
      ? data.setting.backLayout
      : DEFAULT_ID_CARD_BACK_FIELDS;

  const previewData: IdCardPreviewData | null = data?.profile
    ? {
        fullName: data.profile.fullName,
        studentNumber: data.profile.studentNumber,
        photoUrl: data.profile.photoUrl,
        institutionLogoUrl: data.profile.institutionLogoUrl,
        institutionName: data.profile.institutionName,
        departmentName: data.profile.departmentName,
        officeName: data.profile.officeName,
        periodText: data.profile.periodText,
      }
    : null;

  const institutionLogoPreview = resolveIdCardMediaUrl(
    data?.profile?.institutionLogoUrl,
  );
  const isArchived = data?.internshipStatus === "ARCHIVED";
  const isCandidatePreview = Boolean(data && !data.eligible && !isArchived);
  const isPendingStart = Boolean(
    data?.eligible && data?.internshipStatus === "PENDING",
  );
  const pendingStartLabel = data?.profile?.startDate
    ? formatDate(data.profile.startDate)
    : null;

  const statusBadgeText = data?.internshipStatus
    ? STATUS_LABELS[data.internshipStatus] || data.internshipStatus
    : data?.applicationStatus
      ? APPLICATION_STATUS_LABELS[data.applicationStatus] || "Calon Peserta"
      : "Pratinjau Calon Peserta";

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
          ID Card Peserta Magang
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Lihat pratinjau kartu identitas resmi peserta magang PT PLN (Persero)
          sisi depan dan belakang dari profil Anda sebelum mengunduh file PDF
          siap cetak.
        </p>
      </header>

      {state.isPending ? (
        <IdCardLoading />
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-medium text-destructive">
                Gagal memuat data ID Card
              </p>
              <p className="break-words text-muted-foreground">
                {state.errorMessage ||
                  "Silakan muat ulang halaman untuk mencoba lagi."}
              </p>
            </div>
          </div>
          {service.onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={service.onRetry}
              className="min-h-9 pointer-coarse:min-h-11 bg-background"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      ) : !data || !previewData || !data.profile || isArchived ? (
        <Card className="py-0">
          <CardContent className="flex flex-col items-center justify-center text-center py-10 sm:py-12 px-4 sm:px-6 gap-4">
            <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <IdCard className="size-7" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                ID Card Tidak Tersedia
              </h2>
              <p className="text-sm text-muted-foreground">
                {data?.reason ||
                  "Data profil belum ditemukan untuk menampilkan pratinjau ID Card."}
              </p>
            </div>
            <Button asChild className="min-h-10 pointer-coarse:min-h-11 gap-2">
              <Link
                href={
                  isArchived ? "/intern/dashboard" : "/intern/profile/intern"
                }
              >
                <FileText className="size-4" />
                {isArchived ? "Kembali ke Beranda" : "Lengkapi Profil Magang"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Candidate Preview Mode Banner (before HR approval) */}
          {isCandidatePreview && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-foreground">
                    Mode Pratinjau Calon Peserta Magang
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {data.reason ||
                      "Anda dapat memeriksa tampilan foto, nama, NPM, dan logo kampus terlebih dahulu. Tombol unduh PDF otomatis aktif setelah pengajuan disetujui HR Admin."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!data.hasPhoto && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-10 pointer-coarse:min-h-11 bg-background gap-1.5"
                  >
                    <Link href="/intern/profile/edit?from=id-card">
                      <Camera className="size-4" />
                      Unggah Foto
                    </Link>
                  </Button>
                )}
                <Button
                  asChild
                  size="sm"
                  className="min-h-10 pointer-coarse:min-h-11 gap-1.5"
                >
                  <Link href="/intern/application">
                    <FileText className="size-4" />
                    Status Pengajuan
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {/* Day-1 Entry Readiness Banner (Diterima & Menunggu Tanggal Mulai) */}
          {isPendingStart && data.canDownload && (
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="font-semibold text-foreground">
                    Siap untuk Hari Pertama Masuk Kantor
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    ID Card resmi Anda sudah aktif selama masa menunggu. Unduh
                    file PDF (55 × 85 mm atau lembar cetak A4), lalu cetak dan
                    bawa sebagai bukti melapor diri pada hari pertama masuk{" "}
                    {pendingStartLabel ? (
                      <>
                        tanggal{" "}
                        <strong className="text-foreground">
                          {pendingStartLabel}
                        </strong>{" "}
                      </>
                    ) : null}
                    di{" "}
                    <strong className="text-foreground">
                      {data.profile.officeName}
                    </strong>
                    .
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  type="button"
                  size="sm"
                  disabled={Boolean(state.isPreparingPreview)}
                  onClick={() => service.onOpenPreview("card")}
                  className="w-full min-h-10 pointer-coarse:min-h-11 gap-1.5 sm:w-auto"
                >
                  <Eye className="size-4" />
                  Pratinjau &amp; Unduh
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full min-h-10 pointer-coarse:min-h-11 gap-1.5 bg-background sm:w-auto"
                >
                  <Link href="/intern/onboarding">
                    <BookOpenCheck className="size-4" />
                    Baca Orientasi
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {/* Day-1 Entry Readiness Banner (Diterima & Menunggu Tanggal Mulai) */}
          {isPendingStart && data.canDownload && (
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="font-semibold text-foreground">
                    Siap untuk Hari Pertama Masuk Kantor
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    ID Card resmi Anda sudah aktif selama masa menunggu. Unduh
                    file PDF (55 × 85 mm atau lembar cetak A4), lalu cetak dan
                    bawa sebagai bukti melapor diri pada hari pertama masuk{" "}
                    {pendingStartLabel ? (
                      <>
                        tanggal{" "}
                        <strong className="text-foreground">
                          {pendingStartLabel}
                        </strong>{" "}
                      </>
                    ) : null}
                    di{" "}
                    <strong className="text-foreground">
                      {data.profile.officeName}
                    </strong>
                    .
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  type="button"
                  size="sm"
                  disabled={Boolean(state.isPreparingPreview)}
                  onClick={() => service.onOpenPreview("card")}
                  className="w-full min-h-10 pointer-coarse:min-h-11 gap-1.5 sm:w-auto"
                >
                  <Eye className="size-4" />
                  Pratinjau &amp; Unduh
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full min-h-10 pointer-coarse:min-h-11 gap-1.5 bg-background sm:w-auto"
                >
                  <Link href="/intern/onboarding">
                    <BookOpenCheck className="size-4" />
                    Baca Orientasi
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {/* Actionable Warning for Accepted Intern missing Profile Photo or NPM */}
          {data.eligible && !data.canDownload && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
              <div className="flex items-start gap-3">
                <Camera className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-foreground">
                    Lengkapi Data Profil Sebelum Mengunduh ID Card
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isPendingStart
                      ? `ID Card wajib dicetak sebagai bukti masuk hari pertama. ${
                          data.reason ||
                          "Lengkapi foto profil dan NPM/NIM terlebih dahulu agar kartu identitas siap diunduh."
                        }`
                      : data.reason ||
                        "Foto profil dan NPM/NIM wajib terisi agar kartu identitas tercetak lengkap."}
                  </p>
                </div>
              </div>
              <Button
                asChild
                size="sm"
                className="min-h-10 pointer-coarse:min-h-11 shrink-0 gap-1.5"
              >
                <Link
                  href={
                    !data.hasPhoto
                      ? "/intern/profile/edit?from=id-card"
                      : "/intern/profile/intern"
                  }
                >
                  <UserPen className="size-4" />
                  {!data.hasPhoto
                    ? "Unggah Foto Profil"
                    : "Lengkapi Profil Magang"}
                </Link>
              </Button>
            </div>
          )}

          {/* Informational Notice when Institution Logo is Missing */}
          {!data.hasInstitutionLogo && data.profile.institutionName && (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" />
              <p>
                Logo kampus untuk{" "}
                <strong className="text-foreground">
                  {data.profile.institutionName}
                </strong>{" "}
                belum tersedia pada data master institusi. ID Card tetap dapat
                dilihat dan diunduh.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 @3xl/main:grid-cols-12 gap-4 sm:gap-6 items-start">
            {/* Left Column: Single Switchable Front/Back ID Card Preview */}
            <Card className="@3xl/main:col-span-6">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Pratinjau ID Card</CardTitle>
                  <CardDescription>
                    Gunakan tombol switch untuk melihat sisi depan dan belakang
                    (55 × 85 mm).
                  </CardDescription>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => service.onOpenPreview("card")}
                  className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs"
                >
                  <Maximize2 className="size-3.5" />
                  <span>Perbesar</span>
                </Button>
              </CardHeader>

              <CardContent className="flex justify-center">
                <IdCardFlipPreview
                  frontTemplateUrl={data.setting.frontTemplateUrl}
                  backTemplateUrl={data.setting.backTemplateUrl}
                  frontLayout={frontLayout}
                  backLayout={backLayout}
                  data={previewData}
                  maxWidthClassName="max-w-[240px] sm:max-w-[300px]"
                />
              </CardContent>
            </Card>

            {/* Right Column: Profile Data Summary & Preview-Before-Download Actions */}
            <div className="@3xl/main:col-span-6 space-y-4 sm:space-y-5">
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">
                      Data Tercetak dari Profil
                    </CardTitle>
                    <Badge
                      variant={data.eligible ? "secondary" : "outline"}
                      className="text-xs"
                    >
                      {statusBadgeText}
                    </Badge>
                  </div>
                  <CardDescription>
                    Seluruh informasi diambil otomatis dari akun dan profil
                    magang Anda.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border/60">
                    <span className="text-muted-foreground text-xs">
                      Foto Profil
                    </span>
                    {data.hasPhoto ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="size-3.5" /> Tersedia
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="size-3.5" /> Belum diunggah
                      </span>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-3 py-1.5 border-b border-border/60">
                    <span className="text-muted-foreground text-xs shrink-0">
                      Nama Lengkap
                    </span>
                    <span className="text-right font-semibold text-foreground text-xs sm:text-sm">
                      {data.profile.fullName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border/60">
                    <span className="text-muted-foreground text-xs">
                      NPM / NIM
                    </span>
                    <span className="font-mono font-semibold text-foreground text-xs sm:text-sm">
                      {data.profile.studentNumber || "-"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border/60">
                    <span className="text-muted-foreground text-xs shrink-0">
                      Institusi &amp; Logo
                    </span>
                    <div className="flex items-center gap-2 min-w-0">
                      {institutionLogoPreview ? (
                        <img
                          src={institutionLogoPreview}
                          alt={data.profile.institutionName}
                          className="size-6 object-contain shrink-0"
                        />
                      ) : (
                        <Building2 className="size-4 text-muted-foreground shrink-0" />
                      )}
                      <span className="text-right text-xs font-medium text-foreground truncate">
                        {data.profile.institutionShortName ||
                          data.profile.institutionName ||
                          "-"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-3 py-1.5 border-b border-border/60">
                    <span className="text-muted-foreground text-xs shrink-0">
                      Unit &amp; Bidang
                    </span>
                    <span className="text-right text-xs text-foreground">
                      {data.profile.departmentName
                        ? `${data.profile.departmentName} (${data.profile.officeName})`
                        : data.profile.officeName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1.5">
                    <span className="text-muted-foreground text-xs">
                      Periode Magang
                    </span>
                    <span className="text-right text-xs font-medium text-foreground">
                      {data.profile.periodText}
                    </span>
                  </div>
                </CardContent>

                <CardFooter className="flex flex-col gap-2.5 border-t pt-4">
                  <Button
                    type="button"
                    size="lg"
                    disabled={
                      !data.canDownload || Boolean(state.isPreparingPreview)
                    }
                    onClick={() => service.onOpenPreview("card")}
                    className="w-full min-h-11 h-auto py-2.5 gap-2 font-semibold shadow-xs whitespace-normal text-center text-xs sm:text-sm"
                  >
                    <Eye className="size-4 shrink-0" />
                    <span>Pratinjau &amp; Unduh ID Card (55 × 85 mm)</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      !data.canDownload || Boolean(state.isPreparingPreview)
                    }
                    onClick={() => service.onOpenPreview("a4")}
                    className="w-full min-h-11 h-auto py-2.5 gap-2 whitespace-normal text-center text-xs sm:text-sm"
                  >
                    <Printer className="size-4 shrink-0" />
                    <span>Pratinjau Lembar Cetak A4 (Siap Potong)</span>
                  </Button>

                  {!data.canDownload && (
                    <p className="w-full text-[11px] text-muted-foreground text-center">
                      {!data.eligible
                        ? "Unduhan PDF aktif setelah pengajuan magang Anda disetujui HR Admin."
                        : "Lengkapi foto profil dan NPM/NIM untuk mengaktifkan unduhan PDF."}
                    </p>
                  )}

                  <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <Link
                      href="/intern/profile/edit?from=id-card"
                      className="text-primary hover:underline font-medium inline-flex items-center gap-1 min-h-9"
                    >
                      <UserPen className="size-3.5" />
                      Ganti Foto / Nama di Profil
                    </Link>
                    <span className="text-muted-foreground font-mono text-[11px]">
                      Cetak skala 100%
                    </span>
                  </div>
                </CardFooter>
              </Card>
            </div>
          </div>

          {data.eligible ? (
            <InternRfidConnectionCard
              connection={data.rfidConnection}
              officeName={data.profile.officeName}
              canUseGpsAttendance={data.internshipStatus === "ACTIVE"}
              isRefreshing={state.isRefreshing}
              onRefresh={service.onRefresh}
            />
          ) : null}
        </>
      )}
    </section>
  );
}
