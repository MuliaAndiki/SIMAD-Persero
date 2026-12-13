'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { useApi } from '@/hooks/useService/useApi';
import { buildPublicVerifyPath, buildPublicVerifyUrl } from '@/utils/certificate-retention';
import {
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  Check,
  Copy,
  FileArchive,
  GraduationCap,
  Loader2,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { type FormEvent, useEffect, useState } from 'react';

export interface VerifyCertificateSectionProps {
  initialCode?: string;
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

export function VerifyCertificateSection({ initialCode = '' }: VerifyCertificateSectionProps) {
  const router = useRouter();
  const api = useApi();

  const normalizedInitial = initialCode.trim();
  const [inputCode, setInputCode] = useState(normalizedInitial);
  const [activeCode, setActiveCode] = useState(normalizedInitial);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const trimmed = initialCode.trim();
    setInputCode(trimmed);
    setActiveCode(trimmed);
  }, [initialCode]);

  const verifyQuery = api.certificate.query.verify(
    { verificationCode: activeCode },
    { enabled: Boolean(activeCode) },
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = inputCode.trim();
    if (!cleaned) return;
    setActiveCode(cleaned);
    router.push(buildPublicVerifyPath(cleaned));
  };

  const handleCopyCode = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures on non-HTTPS previews
    }
  };

  const verifyData = verifyQuery.data;
  const cert = verifyData?.certificate ?? null;
  const qrVerifyUrl = buildPublicVerifyUrl(cert?.verificationCode ?? activeCode);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0ba1b9] text-white shadow-xs">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0b8a9f]">
                PT PLN (Persero) · SIMAD
              </p>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                Verifikasi Keaslian Sertifikat Magang
              </h1>
            </div>
          </div>

          <Button asChild variant="outline" size="sm" className="min-h-10 gap-1.5">
            <Link href="/home">
              <ArrowLeft className="h-4 w-4" />
              Beranda SIMAD
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <Card className="border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-3">
            <label
              htmlFor="certificate-verify-input"
              className="block text-sm font-semibold text-slate-800"
            >
              Masukkan Kode Pribadi Sertifikat atau Nomor Sertifikat
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="certificate-verify-input"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  placeholder="Contoh: SIMAD-AB23-CD45 atau SIMAD/BNA/2026/001"
                  className="min-h-11 pl-10 font-mono text-base uppercase md:text-sm"
                />
              </div>
              <Button
                type="submit"
                disabled={!inputCode.trim() || verifyQuery.isFetching}
                className="min-h-11 gap-2 bg-[#0ba1b9] px-6 text-white hover:bg-[#098ca1]"
              >
                {verifyQuery.isFetching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memeriksa...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Verifikasi Sertifikat
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-slate-500">
              Pindai QR Code pada sertifikat magang atau masukkan kode pribadi{' '}
              <span className="font-mono font-semibold text-slate-700">SIMAD-XXXX-XXXX</span> untuk
              memvalidasi keaslian dokumen.
            </p>
          </form>
        </Card>

        {!activeCode && (
          <Card className="border-dashed border-slate-300 bg-white p-8 text-center">
            <div className="mx-auto flex max-w-md flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-[#0ba1b9]">
                <QrCode className="h-7 w-7" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                Sistem Pengesahan QR Elektronik Permanen
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Setiap sertifikat magang SIMAD disahkan menggunakan QR Code dan kode pribadi unik
                tanpa tanda tangan basah. Status keaslian tetap tersimpan permanen meskipun arsip
                PDF di penyimpanan awan telah melewati masa retensi 15 hari.
              </p>
            </div>
          </Card>
        )}

        {activeCode && verifyQuery.isLoading && (
          <Card className="border-slate-200 bg-white p-10 text-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#0ba1b9]" />
              <p className="text-sm font-medium text-slate-600">
                Memeriksa keaslian kode <span className="font-mono font-bold">{activeCode}</span>...
              </p>
            </div>
          </Card>
        )}

        {activeCode && !verifyQuery.isLoading && verifyQuery.isError && (
          <Card className="border-rose-200 bg-rose-50/70 p-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
                <div>
                  <h2 className="text-base font-bold text-rose-900">
                    Gagal Menghubungi Server Verifikasi
                  </h2>
                  <p className="mt-1 text-sm text-rose-800">
                    {verifyQuery.error instanceof Error
                      ? verifyQuery.error.message
                      : 'Terjadi kendala saat memeriksa sertifikat.'}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => void verifyQuery.refetch()}
                className="min-h-11 shrink-0 border-rose-300 bg-white text-rose-700 hover:bg-rose-50"
              >
                Coba Lagi
              </Button>
            </div>
          </Card>
        )}

        {activeCode &&
          !verifyQuery.isLoading &&
          !verifyQuery.isError &&
          verifyData &&
          (!verifyData.valid || !cert) && (
            <Card className="border-rose-200 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="destructive">Tidak Terverifikasi</Badge>
                    <span className="font-mono text-xs text-slate-500 break-all">{activeCode}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Sertifikat Tidak Ditemukan atau Belum Resmi Terbit
                  </h2>
                  <p className="text-sm text-slate-600">
                    {verifyData.message ||
                      'Pastikan kode pribadi sertifikat atau nomor sertifikat sudah dimasukkan dengan benar.'}
                  </p>
                </div>
              </div>
            </Card>
          )}

        {activeCode &&
          !verifyQuery.isLoading &&
          !verifyQuery.isError &&
          verifyData?.valid &&
          cert && (
            <div className="space-y-5">
              <Card className="overflow-hidden border-emerald-200 bg-white shadow-xs">
                <div className="border-b border-emerald-100 bg-emerald-50/70 px-5 py-4 sm:px-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                            Sertifikat Asli & Sah
                          </Badge>
                          <Badge
                            variant="outline"
                            className="border-emerald-300 bg-white text-emerald-800"
                          >
                            Pengesahan QR Resmi
                          </Badge>
                        </div>
                        <p className="mt-1 text-sm font-medium text-emerald-950">
                          {verifyData.message}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 md:grid-cols-[1fr_auto]">
                  <div className="space-y-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Penerima Sertifikat
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
                        {cert.recipientName}
                      </h2>
                      <p className="text-sm text-slate-600">
                        NIM / NISN:{' '}
                        <span className="font-mono font-medium">{cert.studentNumber}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <Award className="h-3.5 w-3.5 text-[#0ba1b9]" />
                          Nomor Sertifikat
                        </span>
                        <p className="font-mono text-sm font-semibold break-all text-slate-900">
                          {cert.certificateNumber || '-'}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <QrCode className="h-3.5 w-3.5 text-[#0ba1b9]" />
                          Kode Pribadi Sertifikat
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-mono text-sm font-bold break-all text-[#0b8a9f]">
                            {cert.verificationCode || '-'}
                          </p>
                          {cert.verificationCode && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleCopyCode(cert.verificationCode!)}
                              className="h-7 px-2 text-xs"
                            >
                              {copied ? (
                                <>
                                  <Check className="mr-1 h-3 w-3 text-emerald-600" />
                                  Disalin
                                </>
                              ) : (
                                <>
                                  <Copy className="mr-1 h-3 w-3" />
                                  Salin
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <GraduationCap className="h-3.5 w-3.5 text-[#0ba1b9]" />
                          Institusi / Program Studi
                        </span>
                        <p className="text-sm font-semibold text-slate-900">
                          {cert.institutionName}
                        </p>
                        <p className="text-xs text-slate-600">{cert.majorName}</p>
                      </div>

                      <div className="space-y-1">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <Building2 className="h-3.5 w-3.5 text-[#0ba1b9]" />
                          Unit & Bidang Penempatan
                        </span>
                        <p className="text-sm font-semibold text-slate-900">
                          {cert.unitName || cert.officeLocation}
                        </p>
                        <p className="text-xs text-slate-600">{cert.department}</p>
                      </div>

                      <div className="space-y-1">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <Calendar className="h-3.5 w-3.5 text-[#0ba1b9]" />
                          Periode & Tanggal Terbit
                        </span>
                        <p className="text-sm font-semibold text-slate-900">
                          {formatDateId(cert.period.startDate)} s.d.{' '}
                          {formatDateId(cert.period.endDate)}
                        </p>
                        <p className="text-xs text-slate-600">
                          Diterbitkan: {formatDateId(cert.issuedAt)}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <UserCheck className="h-3.5 w-3.5 text-[#0ba1b9]" />
                          Pejabat Pengesah (QR Elektronik)
                        </span>
                        <p className="text-sm font-semibold text-slate-900">{cert.signerName}</p>
                        <p className="text-xs text-slate-600">{cert.signerRole}</p>
                      </div>
                    </div>

                    {cert.evaluation && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3">
                        <span className="text-xs font-semibold uppercase tracking-wide text-sky-900">
                          Hasil Evaluasi Akhir Magang
                        </span>
                        <div className="flex items-center gap-2">
                          <Badge className="bg-[#0ba1b9] text-white hover:bg-[#0ba1b9]">
                            Nilai: {cert.evaluation.finalScore.toFixed(1)}
                          </Badge>
                          {cert.evaluation.grade && (
                            <Badge
                              variant="outline"
                              className="border-sky-300 bg-white text-sky-900"
                            >
                              Grade {cert.evaluation.grade}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
                    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
                      <QRCodeSVG
                        value={qrVerifyUrl}
                        size={136}
                        level="M"
                        includeMargin={false}
                        fgColor="#0f172a"
                        bgColor="#ffffff"
                      />
                    </div>
                    <p className="mt-3 text-xs font-semibold text-slate-700">QR Pengesahan Resmi</p>
                    <p className="mt-0.5 font-mono text-[11px] break-all text-slate-500">
                      {cert.verificationCode}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5 text-xs text-slate-600 sm:px-6">
                  <div className="flex items-start gap-2">
                    <FileArchive className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                    <p>
                      {cert.pdfAvailable
                        ? 'File PDF sertifikat masih tersedia di penyimpanan sementara Cloudflare R2 (masa simpan 15 hari sejak terbit).'
                        : 'Salinan file PDF pada penyimpanan sementara Cloudflare R2 telah dibersihkan setelah batas retensi 15 hari, namun catatan pengesahan sertifikat dan verifikasi QR ini tetap sah dan aktif permanen.'}
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          )}
      </main>
    </div>
  );
}
