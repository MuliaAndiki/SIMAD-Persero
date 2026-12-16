import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import type { OfficeResponse } from '@/types/api/office.types';
import {
  ATTACHMENT_ALLOWED_EXTENSIONS,
  ATTACHMENT_ALLOWED_MIME_TYPES,
  IMAGE_ALLOWED_EXTENSIONS,
  IMAGE_ALLOWED_MIME_TYPES,
  MAX_UPLOAD_FILE_SIZE,
  validateUploadFile,
} from '@/utils/upload-error';
import {
  Award,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileCheck,
  FileText,
  LayoutTemplate,
  MapPin,
  QrCode,
  RotateCcw,
  Save,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { type FormEvent, useEffect, useState } from 'react';

export interface CertificateSettingSectionState {
  isPending: boolean;
  offices?: OfficeResponse[];
  selectedOfficeId?: string;
  signerName: string;
  signerRole: string;
  certificateNumberFormat?: string;
  templateUrl?: string;
  templateFileName?: string;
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
  onResetTemplate?: () => void;
}

export interface CertificateSettingSectionProps {
  state: CertificateSettingSectionState;
  service: CertificateSettingSectionService;
}

export function CertificateSettingSection({ state, service }: CertificateSettingSectionProps) {
  const [signerName, setSignerName] = useState(state.signerName);
  const [signerRole, setSignerRole] = useState(state.signerRole);
  const [certificateNumberFormat, setCertificateNumberFormat] = useState(
    state.certificateNumberFormat || 'SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}',
  );
  const [templateFile, setTemplateFile] = useState<File | undefined>();
  const [templatePreviewUrl, setTemplatePreviewUrl] = useState<string | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);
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

  // Handle template file change and create temporary preview
  const handleTemplateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label: 'template sertifikat',
      maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
      allowedMimes: ATTACHMENT_ALLOWED_MIME_TYPES,
      allowedExts: ATTACHMENT_ALLOWED_EXTENSIONS,
      invalidTypeMessage: 'Format template harus PDF, PNG, JPG, JPEG, atau WebP.',
    });
    if (validationError) {
      setTemplateError(validationError);
      e.target.value = '';
      return;
    }

    setTemplateError(null);
    setTemplateFile(file);
    if (templatePreviewUrl) {
      URL.revokeObjectURL(templatePreviewUrl);
    }
    setTemplatePreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleClearTemplateFile = () => {
    setTemplateFile(undefined);
    setTemplateError(null);
    if (templatePreviewUrl) {
      URL.revokeObjectURL(templatePreviewUrl);
      setTemplatePreviewUrl(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await service.onSaveSettings({
        officeLocationId: state.selectedOfficeId === 'ALL' ? undefined : state.selectedOfficeId,
        signerName,
        signerRole,
        certificateNumberFormat,
        templateFile,
      });
      // Clear temporary selected files after successful save
      setTemplateFile(undefined);
    } finally {
      setIsSaving(false);
    }
  };

  const effectiveTemplateUrl = templatePreviewUrl || state.templateUrl;
  const effectiveTemplateName = templateFile?.name || state.templateFileName;
  const hasCustomTemplate = !!effectiveTemplateUrl;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Pengaturan Sertifikat
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola template sertifikat A4 (29,7 cm × 21 cm) di Cloudflare R2, pengesahan QR-only
            dengan masa simpan PDF 15 hari, serta identitas pejabat penanggung jawab per kantor.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            asChild
            className="w-full sm:w-auto min-h-10 pointer-coarse:min-h-11 flex items-center gap-2 shadow-sm"
          >
            <Link href="/hr_admin/certificate-setting/certificate-builder">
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
          {state.offices && state.offices.length > 0 && service.onSelectOffice && (
            <Card className="gap-0 border-primary/20 bg-primary/5 py-0">
              <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-foreground">Lokasi Kantor Target</h4>
                    <p className="text-xs text-muted-foreground">
                      Pilih kantor untuk konfigurasi sertifikat spesifik atau default.
                    </p>
                  </div>
                </div>
                <div className="w-full sm:w-64">
                  <Select
                    value={state.selectedOfficeId || 'ALL'}
                    onValueChange={service.onSelectOffice}
                  >
                    <SelectTrigger className="h-9 pointer-coarse:h-11 w-full bg-background">
                      <SelectValue placeholder="Pilih Kantor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Pengaturan Umum (Default PLN)</SelectItem>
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

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Card 1: Identitas Penandatangan */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Identitas Penandatangan</CardTitle>
                <CardDescription>
                  Informasi ini akan tercetak pada bagian tanda tangan di sertifikat magang yang
                  diterbitkan untuk unit kantor ini.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <label
                    htmlFor="signerName"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Nama Penandatangan
                  </label>
                  <Input
                    id="signerName"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="Contoh: NURLANA"
                    disabled={state.isPending || isSaving}
                    className="h-9 pointer-coarse:h-11 text-base md:text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="signerRole"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Jabatan Penandatangan
                  </label>
                  <Input
                    id="signerRole"
                    value={signerRole}
                    onChange={(e) => setSignerRole(e.target.value)}
                    placeholder="Contoh: Senior Manager Keuangan, Komunikasi & Umum"
                    disabled={state.isPending || isSaving}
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
                    onChange={(e) => setCertificateNumberFormat(e.target.value)}
                    placeholder="Contoh: SIMAD/{OFFICE_CODE}/{YEAR}/{NUM}"
                    disabled={state.isPending || isSaving}
                    className="h-9 pointer-coarse:h-11 text-base md:text-sm"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Variabel dinamis yang didukung: <code>{'{YEAR}'}</code>,{' '}
                    <code>{'{MONTH}'}</code>, <code>{'{NUM}'}</code>, <code>{'{OFFICE_CODE}'}</code>
                    .
                  </p>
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
                  Sertifikat tidak lagi memerlukan unggah gambar tanda tangan. Sistem otomatis
                  menanamkan QR Code vektor dan kode pribadi unik pada setiap sertifikat terbit.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-muted-foreground">
                <div className="flex items-start gap-2.5 rounded-lg border bg-background p-3">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <p>
                    <strong className="text-foreground">Verifikasi QR &amp; Kode Pribadi:</strong>{' '}
                    Setiap peserta mendapatkan kode pribadi berformat{' '}
                    <span className="font-mono font-semibold text-foreground">SIMAD-XXXX-XXXX</span>{' '}
                    yang dapat divalidasi secara publik melalui halaman{' '}
                    <Link href="/verify" className="font-medium text-primary underline">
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
                    </strong>{' '}
                    File PDF tersimpan di R2 selama 15 hari sejak terbit (dengan notifikasi H-3 ke
                    peserta) sebelum dibersihkan otomatis untuk menjaga kapasitas storage.
                    Verifikasi QR tetap sah permanen.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Card 3: Upload Template Sertifikat */}
            <Card className="overflow-hidden pb-0">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-lg">Template Sertifikat</CardTitle>
                  <Badge
                    variant="outline"
                    className="text-xs font-mono font-medium border-amber-500/40 text-amber-700 dark:text-amber-300"
                  >
                    A4 Landscape (29,7 cm × 21 cm)
                  </Badge>
                </div>
                <CardDescription>
                  Ganti desain template sertifikat dengan mengunggah file baru ke Cloudflare R2
                  (folder <code>certificate-templates/</code>). Menggunakan standar dimensi{' '}
                  <strong>A4 Landscape: 29,7 cm × 21 cm</strong>.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Active Template Display */}
                {hasCustomTemplate && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded bg-primary/10 flex items-center justify-center text-primary">
                        <FileText className="size-5" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 text-emerald-500" />
                          {templateFile ? 'Template Baru Siap Diunggah' : 'Template Kustom Aktif'}
                        </span>
                        <span className="text-xs text-muted-foreground truncate max-w-[240px]">
                          {effectiveTemplateName || 'template.pdf'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {templateFile ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleClearTemplateFile}
                          className="text-destructive hover:bg-destructive/10"
                        >
                          Batalkan
                        </Button>
                      ) : (
                        service.onResetTemplate && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={service.onResetTemplate}
                            className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
                          >
                            <RotateCcw className="size-3.5" />
                            Default PLN
                          </Button>
                        )
                      )}
                    </div>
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
                        ? 'Ganti template sertifikat'
                        : 'Unggah template sertifikat'}
                    </span>
                    <Input
                      id="template-upload"
                      name="template-upload"
                      type="file"
                      accept=".pdf, image/png, image/jpeg, image/webp"
                      className="sr-only"
                      onChange={handleTemplateChange}
                      disabled={state.isPending || isSaving}
                    />
                  </label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Format PDF, PNG, JPG, atau WebP (Maks. 1 MB). Dimensi template:{' '}
                    <strong>A4 Landscape (29,7 cm × 21 cm)</strong>.
                  </p>
                  {templateError && (
                    <p className="text-xs text-destructive mt-2">{templateError}</p>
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
                  <Link href="/hr_admin/certificate-setting/certificate-builder">
                    <LayoutTemplate className="size-4 text-violet-500" />
                    Atur Tata Letak di Layout Builder
                  </Link>
                </Button>
                <Button
                  type="submit"
                  disabled={state.isPending || isSaving}
                  className="w-full sm:w-auto sm:ml-auto min-h-9 pointer-coarse:min-h-11"
                >
                  <Save className="mr-2 size-4" />
                  {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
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
                  <Badge variant={hasCustomTemplate ? 'default' : 'secondary'} className="text-xs">
                    {hasCustomTemplate ? 'Template Kustom (Cloudflare R2)' : 'Template Default PLN'}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-mono border-amber-500/40 text-amber-700 dark:text-amber-300"
                  >
                    29,7 × 21 cm
                  </Badge>
                </div>

                {/* Proportional A4 Landscape Miniature Box (29.7 / 21 = 297/210) */}
                <div className="w-full max-w-[208px] aspect-[297/210] rounded-lg border border-border bg-white dark:bg-slate-900 shadow-sm flex flex-col items-center justify-center p-2 mb-3 relative overflow-hidden group">
                  <Award className="size-9 text-amber-500/70 mb-1" />
                  <span className="text-[10px] font-bold text-foreground tracking-wider uppercase">
                    Sertifikat Magang
                  </span>
                  <span className="text-[9px] text-muted-foreground">PT PLN (Persero)</span>
                  <span className="text-[8px] font-mono text-muted-foreground/70 mt-1">
                    A4 • 29,7 × 21,0 cm
                  </span>
                </div>

                <p className="text-xs font-semibold text-foreground truncate max-w-[200px]">
                  {effectiveTemplateName || 'Template_Sertifikat_PLN.pdf'}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {hasCustomTemplate ? 'Disimpan di Cloudflare R2' : 'Template bawaan sistem'}
                </p>

                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="mt-4 w-full flex items-center justify-center gap-1.5 text-xs"
                >
                  <Link href="/hr_admin/certificate-setting/certificate-builder">
                    <LayoutTemplate className="size-3.5 text-violet-500" />
                    Buka Layout Builder
                  </Link>
                </Button>
              </div>

              {state.templateUrl && (
                <div className="pt-2 border-t">
                  <a
                    href={state.templateUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between text-xs text-primary hover:underline"
                  >
                    <span>Lihat file template di R2</span>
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
                <span className="text-xs text-muted-foreground">Banda Aceh, 31 Agustus 2026</span>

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
                  {signerName || 'NURLANA'}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {signerRole || 'Senior Manager Keuangan, Komunikasi & Umum'}
                </span>
                <span className="text-[10px] text-muted-foreground">PLN UID Aceh</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
