"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/atoms/alert-dialog";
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
import { Input } from "@/components/atoms/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/atoms/select";
import {
  getAspectRatioWarning,
  readImageDimensions,
} from "@/components/organisms/builder/canvas-math";
import type { OfficeResponse } from "@/types/api/office.types";
import {
  CERTIFICATE_ASPECT_RATIO,
  CERTIFICATE_DEFAULT_TEMPLATE_URL,
  resolveCertificateTemplateUrl,
  resolveSafeCertificateTemplateHref,
} from "@/utils/certificate-layout";
import {
  IMAGE_ALLOWED_EXTENSIONS,
  IMAGE_ALLOWED_MIME_TYPES,
  MAX_UPLOAD_FILE_SIZE,
  validateUploadFile,
} from "@/utils/upload-error";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileCheck,
  Image as ImageIcon,
  LayoutTemplate,
  MapPin,
  QrCode,
  RotateCcw,
  Save,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { type FormEvent, useEffect, useMemo, useState } from "react";

export interface CertificateSettingSectionState {
  isPending: boolean;
  isResetting?: boolean;
  officeError?: string | null;
  offices?: OfficeResponse[];
  selectedOfficeId?: string;
  selectedOfficeName?: string;
  signerName: string;
  signerRole: string;
  certificateNumberFormat?: string;
  templateUrl?: string;
  templateFileName?: string;
  isTemplateInherited?: boolean;
  hasOwnTemplate?: boolean;
}

export interface CertificateSettingSectionService {
  onSelectOffice?: (officeId: string) => void;
  onSaveSettings: (data: {
    officeLocationId?: string;
    signerName: string;
    signerRole: string;
    certificateNumberFormat?: string;
    templateFile?: File;
  }) => Promise<void>;
  onResetTemplate?: () => Promise<void>;
  onRetryOfficeSetting?: () => void;
}

export interface CertificateSettingSectionProps {
  state: CertificateSettingSectionState;
  service: CertificateSettingSectionService;
}

const DEFAULT_FORMAT = "SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}";
const SAFE_NUMBER_FORMAT_REGEX = /^[A-Za-z0-9/_\-.{} ]+$/;

function buildSampleCertificateNumber(
  format: string,
  officeName: string,
): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const cleanedOffice = officeName
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
  const officeCode = cleanedOffice || "PLN";
  return (format.trim() || DEFAULT_FORMAT)
    .replaceAll("{YEAR}", year)
    .replaceAll("{MONTH}", month)
    .replaceAll("{OFFICE_CODE}", officeCode)
    .replaceAll("{NUM}", "0001");
}

export function CertificateSettingSection({
  state,
  service,
}: CertificateSettingSectionProps) {
  const [signerName, setSignerName] = useState(state.signerName);
  const [signerRole, setSignerRole] = useState(state.signerRole);
  const [certificateNumberFormat, setCertificateNumberFormat] = useState(
    state.certificateNumberFormat || DEFAULT_FORMAT,
  );
  const [templateFile, setTemplateFile] = useState<File | undefined>();
  const [templatePreviewUrl, setTemplatePreviewUrl] = useState<string | null>(
    null,
  );
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [aspectWarning, setAspectWarning] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewImgError, setPreviewImgError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSignerName(state.signerName);
  }, [state.signerName]);

  useEffect(() => {
    setSignerRole(state.signerRole);
  }, [state.signerRole]);

  useEffect(() => {
    if (state.certificateNumberFormat) {
      setCertificateNumberFormat(state.certificateNumberFormat);
    }
  }, [state.certificateNumberFormat]);

  // Reset file draft setiap kali ganti kantor agar tidak nyasar ke kantor lain
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional reset on scope switch
  useEffect(() => {
    setTemplateFile(undefined);
    setTemplatePreviewUrl(null);
    setTemplateError(null);
    setAspectWarning(null);
    setFormError(null);
    setPreviewImgError(false);
  }, [state.selectedOfficeId]);

  // Revoke Blob URL secara otomatis setiap kali URL berganti atau komponen unmount
  useEffect(() => {
    return () => {
      if (templatePreviewUrl) {
        URL.revokeObjectURL(templatePreviewUrl);
      }
    };
  }, [templatePreviewUrl]);

  // Reset error fallback gambar saat URL template berubah
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset error flag on src change
  useEffect(() => {
    setPreviewImgError(false);
  }, [templatePreviewUrl, state.templateUrl]);

  const handleTemplateChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label: "template sertifikat",
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: IMAGE_ALLOWED_MIME_TYPES,
      allowedExts: IMAGE_ALLOWED_EXTENSIONS,
      invalidTypeMessage:
        "Format template sertifikat harus berupa gambar PNG, JPG, JPEG, atau WebP.",
    });
    if (validationError) {
      setTemplateError(validationError);
      return;
    }

    setTemplateError(null);
    setTemplateFile(file);
    setTemplatePreviewUrl(URL.createObjectURL(file));

    const dims = await readImageDimensions(file);
    if (dims) {
      setAspectWarning(
        getAspectRatioWarning(
          dims.width,
          dims.height,
          CERTIFICATE_ASPECT_RATIO,
          "A4 Landscape (29,7 x 21 cm)",
        ),
      );
    } else {
      setAspectWarning(null);
    }
  };

  const handleClearTemplateFile = () => {
    setTemplateFile(undefined);
    setTemplatePreviewUrl(null);
    setTemplateError(null);
    setAspectWarning(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = signerName.trim();
    const trimmedRole = signerRole.trim();
    const trimmedFormat = certificateNumberFormat.trim() || DEFAULT_FORMAT;

    if (trimmedName.length < 2) {
      setFormError("Nama pejabat pengesahan minimal 2 karakter.");
      return;
    }
    if (trimmedRole.length < 2) {
      setFormError("Jabatan pejabat pengesahan minimal 2 karakter.");
      return;
    }
    if (!SAFE_NUMBER_FORMAT_REGEX.test(trimmedFormat)) {
      setFormError(
        "Format nomor sertifikat hanya boleh memuat huruf, angka, spasi, /, _, -, ., dan placeholder {...}.",
      );
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      await service.onSaveSettings({
        officeLocationId:
          state.selectedOfficeId === "ALL" ? undefined : state.selectedOfficeId,
        signerName: trimmedName,
        signerRole: trimmedRole,
        certificateNumberFormat: trimmedFormat,
        templateFile,
      });
      // Hanya bersihkan file staging & preview jika simpan benar-benar berhasil
      setTemplateFile(undefined);
      setTemplatePreviewUrl(null);
      setAspectWarning(null);
    } catch {
      // Pertahankan file & preview agar user dapat mencoba simpan ulang tanpa memilih file lagi
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!service.onResetTemplate) return;
    try {
      await service.onResetTemplate();
      setTemplateFile(undefined);
      setTemplatePreviewUrl(null);
      setAspectWarning(null);
    } catch {
      // Error sudah ditangani dengan toast di container
    }
  };

  const isOfficeScope = Boolean(
    state.selectedOfficeId && state.selectedOfficeId !== "ALL",
  );
  const builderHref = isOfficeScope
    ? `/hr_admin/certificate-setting/certificate-builder?officeId=${encodeURIComponent(state.selectedOfficeId!)}`
    : "/hr_admin/certificate-setting/certificate-builder";

  const resolvedSavedPreviewSrc = useMemo(
    () => resolveCertificateTemplateUrl(state.templateUrl),
    [state.templateUrl],
  );
  const safeTemplateHref = useMemo(
    () => resolveSafeCertificateTemplateHref(state.templateUrl),
    [state.templateUrl],
  );
  const miniaturePreviewSrc = previewImgError
    ? CERTIFICATE_DEFAULT_TEMPLATE_URL
    : templatePreviewUrl || resolvedSavedPreviewSrc;

  const hasCustomTemplate = Boolean(templatePreviewUrl || state.templateUrl);
  const effectiveTemplateName = templateFile?.name || state.templateFileName;
  const formattedToday = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date()),
    [],
  );
  const sampleNumberPreview = useMemo(
    () =>
      buildSampleCertificateNumber(
        certificateNumberFormat,
        state.selectedOfficeName || "PLN",
      ),
    [certificateNumberFormat, state.selectedOfficeName],
  );

  const templateStatusBadge = templateFile
    ? { label: "Template Baru (Belum Disimpan)", variant: "default" as const }
    : isOfficeScope
      ? state.hasOwnTemplate
        ? { label: "Override Kantor", variant: "default" as const }
        : state.isTemplateInherited && state.templateUrl
          ? { label: "Warisan Global", variant: "secondary" as const }
          : { label: "Template Default PLN", variant: "secondary" as const }
      : state.templateUrl
        ? { label: "Template Global Kustom", variant: "default" as const }
        : { label: "Template Default PLN", variant: "secondary" as const };

  const isBusy = state.isPending || isSaving || Boolean(state.isResetting);
  const isSaveDisabled = isBusy || Boolean(state.officeError);

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Pengaturan Sertifikat
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola latar sertifikat A4 (29,7 cm x 21 cm) di Cloudflare R2,
            pengesahan QR-only dengan masa simpan PDF 15 hari, serta identitas
            pejabat pengesahan per kantor.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            asChild
            className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11 flex items-center gap-2 shadow-sm"
          >
            <Link href={builderHref}>
              <LayoutTemplate className="size-4" />
              Buka Layout Builder
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-3">
        {/* Kolom Kiri: Form Pengaturan */}
        <div className="xl:col-span-2 space-y-4 sm:space-y-6">
          {/* Card Kantor Penempatan */}
          {state.offices &&
            state.offices.length > 0 &&
            service.onSelectOffice && (
              <Card className="gap-0 border-primary/20 bg-primary/5 py-0">
                <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        Lokasi Kantor Target
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Pilih kantor untuk konfigurasi sertifikat spesifik atau
                        pengaturan global.
                      </p>
                    </div>
                  </div>
                  <div className="w-full sm:w-64">
                    <Select
                      value={state.selectedOfficeId || "ALL"}
                      onValueChange={service.onSelectOffice}
                    >
                      <SelectTrigger className="h-9 pointer-coarse:h-11 w-full bg-background">
                        <SelectValue placeholder="Pilih Kantor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">
                          Pengaturan Umum (Global)
                        </SelectItem>
                        {state.offices.map((office) => (
                          <SelectItem key={office.id} value={office.id}>
                            {office.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            )}

          {/* Error Muat Pengaturan Kantor */}
          {state.officeError && (
            <Card className="border-destructive/30 bg-destructive/5 py-0">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-destructive">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold">
                      Gagal memuat pengaturan kantor
                    </p>
                    <p className="text-xs opacity-90 break-words">
                      {state.officeError}
                    </p>
                  </div>
                </div>
                {service.onRetryOfficeSetting && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={service.onRetryOfficeSetting}
                    className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
                  >
                    <RotateCcw className="mr-1.5 size-3.5" />
                    Coba Lagi
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Card 1: Identitas Pejabat Pengesahan */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Identitas Pejabat Pengesahan
                </CardTitle>
                <CardDescription>
                  Nama dan jabatan ini tercetak di bawah kode QR verifikasi pada
                  sertifikat magang yang diterbitkan untuk unit kantor ini.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {formError && (
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <label
                    htmlFor="signerName"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Nama Pejabat Pengesahan
                  </label>
                  <Input
                    id="signerName"
                    value={signerName}
                    onChange={(e) => {
                      setSignerName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Contoh: NURLANA"
                    disabled={isSaveDisabled}
                    className="h-9 pointer-coarse:h-11 text-base md:text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="signerRole"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Jabatan Pejabat Pengesahan
                  </label>
                  <Input
                    id="signerRole"
                    value={signerRole}
                    onChange={(e) => {
                      setSignerRole(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Contoh: Senior Manager Keuangan, Komunikasi & Umum"
                    disabled={isSaveDisabled}
                    className="h-9 pointer-coarse:h-11 text-base md:text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="certFormat"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Format Nomor Sertifikat
                  </label>
                  <Input
                    id="certFormat"
                    value={certificateNumberFormat}
                    onChange={(e) => {
                      setCertificateNumberFormat(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Contoh: SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}"
                    disabled={isSaveDisabled}
                    className="h-9 pointer-coarse:h-11 text-base md:text-sm font-mono"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      Variabel: <code>{"{YEAR}"}</code>,{" "}
                      <code>{"{MONTH}"}</code>, <code>{"{NUM}"}</code>,{" "}
                      <code>{"{OFFICE_CODE}"}</code>.
                    </span>
                    <span className="font-mono text-foreground/80">
                      Contoh: {sampleNumberPreview}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Card 2: Kebijakan Pengesahan QR-Only & Retensi R2 15 Hari */}
            <Card className="border-emerald-500/30 bg-emerald-500/5">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <QrCode className="size-5 text-emerald-600" />
                    Pengesahan QR Elektronik &amp; Retensi 15 Hari
                  </CardTitle>
                  <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                    QR-Only Aktif
                  </Badge>
                </div>
                <CardDescription>
                  Sertifikat tidak lagi memerlukan unggah gambar tanda tangan.
                  Sistem otomatis menanamkan QR Code vektor dan kode pribadi
                  unik pada setiap sertifikat terbit.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-muted-foreground">
                <div className="flex items-start gap-2.5 rounded-lg border bg-background p-3">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <p>
                    <strong className="text-foreground">
                      Verifikasi QR &amp; Kode Pribadi:
                    </strong>{" "}
                    Setiap peserta mendapatkan kode pribadi berformat{" "}
                    <span className="font-mono font-semibold text-foreground">
                      SIMAD-XXXX-XXXX
                    </span>{" "}
                    yang dapat divalidasi secara publik melalui halaman{" "}
                    <Link
                      href="/verify"
                      className="font-medium text-primary underline"
                    >
                      /verify
                    </Link>
                    .
                  </p>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border bg-background p-3">
                  <Building2 className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <p>
                    <strong className="text-foreground">
                      Retensi PDF Cloudflare R2 (15 Hari):
                    </strong>{" "}
                    File PDF tersimpan di selama 15 hari sejak terbit (dengan
                    notifikasi H-3 ke peserta) sebelum dibersihkan otomatis
                    untuk menjaga kapasitas storage. Verifikasi QR tetap sah
                    permanen.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Card 3: Upload Template Sertifikat */}
            <Card className="overflow-hidden pb-0">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-lg">
                    Template Latar Sertifikat
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className="text-xs font-mono font-medium border-amber-500/40 text-amber-700 dark:text-amber-300"
                  >
                    A4 Landscape (29,7 cm x 21 cm)
                  </Badge>
                </div>
                <CardDescription>
                  Unggah gambar latar sertifikat beresolusi tinggi (PNG, JPG,
                  atau WebP) ke Cloudflare R2 agar tampil identik pada Layout
                  Builder dan PDF terbitan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Active Template Display */}
                {hasCustomTemplate && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-10 rounded bg-primary/10 flex items-center justify-center text-primary shrink-0">
                        <ImageIcon className="size-5" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                          <span className="truncate">
                            {templateFile
                              ? "Template Baru Siap Diunggah"
                              : isOfficeScope && state.isTemplateInherited
                                ? "Menggunakan Template Global (Warisan)"
                                : "Template Kustom Aktif"}
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground truncate max-w-[240px]">
                          {effectiveTemplateName || "template-sertifikat.webp"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {templateFile ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={handleClearTemplateFile}
                          className="min-h-9 pointer-coarse:min-h-11 text-destructive hover:bg-destructive/10"
                        >
                          Batalkan
                        </Button>
                      ) : (
                        service.onResetTemplate &&
                        state.hasOwnTemplate && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isBusy}
                                className="min-h-9 pointer-coarse:min-h-11 text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
                              >
                                <RotateCcw className="size-3.5" />
                                {isOfficeScope ? "Ikuti Global" : "Default PLN"}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  {isOfficeScope
                                    ? "Hapus Template Khusus Kantor?"
                                    : "Kembalikan ke Template Default PLN?"}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  {isOfficeScope
                                    ? "Template khusus untuk kantor ini akan dilepas dan penerbitan sertifikat akan kembali mengikuti template global."
                                    : "Template global kustom akan dilepas dan sertifikat akan kembali menggunakan latar default PT PLN (Persero)."}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Batal</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => void handleConfirmReset()}
                                >
                                  Ya, Atur Ulang
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )
                      )}
                    </div>
                  </div>
                )}

                {aspectWarning && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                    <span>{aspectWarning}</span>
                  </div>
                )}

                {/* Upload Input Dropzone */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/10 p-6 text-center hover:bg-muted/20 transition-colors">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 mb-3">
                    {templateFile ? (
                      <FileCheck className="size-5 text-primary" />
                    ) : (
                      <UploadCloud className="size-5 text-primary" />
                    )}
                  </div>
                  <label
                    htmlFor="template-upload"
                    className="relative cursor-pointer rounded-md font-semibold text-sm text-primary hover:underline focus-within:outline-none"
                  >
                    <span>
                      {hasCustomTemplate
                        ? "Ganti gambar template sertifikat"
                        : "Unggah gambar template sertifikat"}
                    </span>
                    <Input
                      id="template-upload"
                      name="template-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => void handleTemplateChange(e)}
                      disabled={isSaveDisabled}
                    />
                  </label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Format PNG, JPG, JPEG, atau WebP (Maks. 1 MB). Rekomendasi
                    rasio: <strong>A4 Landscape (29,7 cm x 21 cm)</strong>.
                  </p>
                  {templateError && (
                    <p className="text-xs text-destructive mt-2">
                      {templateError}
                    </p>
                  )}
                </div>
              </CardContent>
              <CardFooter className="bg-muted/40 py-4 px-4 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto flex items-center justify-center gap-2 min-h-9 pointer-coarse:min-h-11"
                >
                  <Link href={builderHref}>
                    <LayoutTemplate className="size-4 text-primary" />
                    Atur Tata Letak di Layout Builder
                  </Link>
                </Button>
                <Button
                  type="submit"
                  disabled={isSaveDisabled}
                  className="w-full sm:w-auto sm:ml-auto min-h-9 pointer-coarse:min-h-11"
                >
                  <Save className="mr-2 size-4" />
                  {isSaving ? "Menyimpan..." : "Simpan Pengaturan"}
                </Button>
              </CardFooter>
            </Card>
          </form>
        </div>

        {/* Kolom Kanan: Status & Live Summary */}
        <div className="space-y-6">
          {/* Card Status Template */}
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="border-b bg-primary/5 px-4 py-3.5 sm:px-6">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="size-4 text-primary" />
                Status Template Sertifikat
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 p-5 text-center">
                <div className="flex flex-wrap items-center justify-center gap-1.5 mb-3">
                  <Badge
                    variant={templateStatusBadge.variant}
                    className="text-xs"
                  >
                    {templateStatusBadge.label}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-mono border-amber-500/40 text-amber-700 dark:text-amber-300"
                  >
                    29,7 x 21 cm
                  </Badge>
                </div>

                {/* Live Proportional A4 Landscape Thumbnail */}
                <div className="w-full max-w-[230px] aspect-[297/210] rounded-lg border border-border bg-white shadow-sm mb-3 relative overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={miniaturePreviewSrc}
                    alt="Pratinjau latar sertifikat A4"
                    className="size-full object-cover"
                    onError={() => setPreviewImgError(true)}
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent px-2 py-1 text-right">
                    <span className="text-[9px] font-mono text-white/95">
                      A4 Landscape
                    </span>
                  </div>
                </div>

                <p className="text-xs font-semibold text-foreground truncate max-w-[210px]">
                  {effectiveTemplateName || "FORMAT.png (Bawaan PLN)"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {templateFile
                    ? "Siap diunggah saat Anda menekan Simpan"
                    : hasCustomTemplate
                      ? isOfficeScope && state.isTemplateInherited
                        ? "Mewarisi template global di Cloudflare R2"
                        : "Disimpan di Cloudflare R2"
                      : "Template bawaan sistem"}
                </p>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="mt-4 w-full min-h-9 pointer-coarse:min-h-11 flex items-center justify-center gap-1.5 text-xs"
                >
                  <Link href={builderHref}>
                    <LayoutTemplate className="size-3.5 text-primary" />
                    Buka Layout Builder
                  </Link>
                </Button>
              </div>

              {safeTemplateHref && (
                <div className="pt-2 border-t">
                  <a
                    href={safeTemplateHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between text-xs text-primary hover:underline"
                  >
                    <span>Lihat gambar template di tab baru</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card Pengesahan QR Aktif */}
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="border-b bg-primary/5 px-4 py-3.5 sm:px-6">
              <CardTitle className="text-base flex items-center gap-2">
                <QrCode className="size-4 text-primary" />
                Blok Pengesahan QR
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-5">
              <div className="rounded-xl border border-border bg-card p-4 flex flex-col items-center text-center shadow-xs">
                <span className="text-xs text-muted-foreground">
                  Banda Aceh, {formattedToday}
                </span>

                <div className="my-3 rounded-lg border border-slate-200 bg-white p-2 shadow-2xs">
                  <QRCodeSVG
                    value="https://simad.pln.co.id/verify/SIMAD-AB23-CD45"
                    size={84}
                    level="M"
                    fgColor="#0f172a"
                    bgColor="#ffffff"
                  />
                </div>
                <span className="font-mono text-[10px] font-semibold text-foreground mb-2">
                  Kode Verifikasi: SIMAD-AB23-CD45
                </span>

                <span className="text-xs font-bold text-foreground uppercase tracking-wide">
                  {signerName.trim() || "NURLANA"}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {signerRole.trim() ||
                    "Senior Manager Keuangan, Komunikasi & Umum"}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {state.selectedOfficeName || "PLN UID Aceh"}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
