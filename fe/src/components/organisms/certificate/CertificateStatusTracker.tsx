'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { CertificateRetentionCountdown } from '@/components/organisms/certificate/CertificateRetentionCountdown';
import { buildPublicVerifyPath, getCertificateRetentionState } from '@/utils/certificate-retention';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileCheck,
  GraduationCap,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export interface CertificateStatusTrackerProps {
  internshipStatus?: string | null;
  certificateNumber?: string | null;
  verificationToken?: string | null;
  generatedAt?: string | null;
  fileExpiresAt?: string | null;
  fileDeletedAt?: string | null;
  hasActiveFile?: boolean;
  hasEvaluation?: boolean;
  hasCertificate?: boolean;
  certificateId?: string | null;
  onDownload?: () => void;
  isDownloading?: boolean;
  /** Sembunyikan tombol Lihat Pratinjau saat sudah berada di halaman /intern/certificate. */
  hidePreviewLink?: boolean;
}

export function CertificateStatusTracker({
  internshipStatus,
  certificateNumber,
  verificationToken,
  generatedAt,
  fileExpiresAt,
  fileDeletedAt,
  hasActiveFile,
  hasEvaluation,
  hasCertificate,
  onDownload,
  isDownloading,
  hidePreviewLink = false,
}: CertificateStatusTrackerProps) {
  const [showMobileSteps, setShowMobileSteps] = useState(false);
  // Determine current step index (0 to 3)
  let currentStep = 0;
  if (hasCertificate || certificateNumber) {
    currentStep = 3;
  } else if (internshipStatus === 'COMPLETED' || internshipStatus === 'EVALUATED') {
    currentStep = 2;
  } else if (hasEvaluation) {
    currentStep = 2;
  } else if (internshipStatus === 'ACTIVE') {
    currentStep = 0;
  } else {
    currentStep = 0;
  }

  const steps = [
    {
      id: 'step-1',
      stepNumber: 1,
      title: 'Pelaksanaan Magang',
      desc: 'Peserta aktif presensi dan kegiatan magang',
      icon: GraduationCap,
      isDone: currentStep > 0,
      isActive: currentStep === 0,
    },
    {
      id: 'step-2',
      stepNumber: 2,
      title: 'Penilaian Pembimbing',
      desc: 'Pengisian evaluasi 6 aspek oleh supervisor',
      icon: FileCheck,
      isDone: currentStep > 1,
      isActive: currentStep === 1,
    },
    {
      id: 'step-3',
      stepNumber: 3,
      title: 'Validasi & Persetujuan HR',
      desc: 'Verifikasi nilai & persetujuan Admin HR',
      icon: ShieldCheck,
      isDone: currentStep > 2,
      isActive: currentStep === 2,
    },
    {
      id: 'step-4',
      stepNumber: 4,
      title: 'Sertifikat Elektronik Terbit',
      desc: 'Sertifikat resmi siap diunduh secara online',
      icon: Award,
      isDone: currentStep === 3,
      isActive: currentStep === 3,
    },
  ];

  const activeStepInfo = steps[currentStep] ?? steps[0];

  return (
    <Card className="gap-3 overflow-hidden border-border/70 p-3.5 sm:p-4 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3 @2xl/main:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              Tahapan Penerbitan Sertifikat Elektronik
            </h3>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Progres penilaian pembimbing hingga pengesahan sertifikat digital resmi.
            </p>
          </div>
        </div>

        {currentStep === 3 ? (
          <Badge className="w-fit shrink-0 bg-emerald-700 text-xs text-white hover:bg-emerald-800">
            <CheckCircle2 className="mr-1 size-3" /> Siap Diunduh
          </Badge>
        ) : (
          <Badge variant="secondary" className="w-fit shrink-0 text-xs">
            <Clock className="mr-1 size-3" /> Tahap {currentStep + 1} / 4
          </Badge>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        {/* Ringkasan Stepper Compact khusus Mobile (<@xl/main) agar tidak memakan 1 layar penuh */}
        <div className="flex flex-col gap-2.5 @xl/main:hidden">
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {steps.map((s) => (
              <div
                key={`bar-${s.id}`}
                className={`h-1.5 rounded-full transition-colors ${
                  s.isDone ? 'bg-emerald-600' : s.isActive ? 'bg-primary' : 'bg-muted'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                Langkah {activeStepInfo.stepNumber}: {activeStepInfo.title}
              </p>
              <p className="text-[11px] text-muted-foreground">{activeStepInfo.desc}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={showMobileSteps}
              onClick={() => setShowMobileSteps((prev) => !prev)}
              className="min-h-9 shrink-0 gap-1 px-2 text-xs text-muted-foreground pointer-coarse:min-h-11"
            >
              <span>{showMobileSteps ? 'Ringkas' : 'Detail'}</span>
              <ChevronDown
                className={`size-3.5 transition-transform ${showMobileSteps ? 'rotate-180' : ''}`}
              />
            </Button>
          </div>
        </div>

        {/* Stepper Grid (selalu tampil di >=@xl/main, opsional expand di mobile) */}
        <div
          className={`${showMobileSteps ? 'grid' : 'hidden'} grid-cols-1 gap-2.5 @xl/main:grid @xl/main:grid-cols-2 @xl/main:gap-3 @4xl/main:grid-cols-4`}
        >
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.id}
                className={`relative flex flex-col gap-1.5 rounded-lg border p-3 transition-colors ${
                  s.isDone
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : s.isActive
                      ? 'border-primary/50 bg-primary/5'
                      : 'border-border/60 bg-muted/20 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex size-6 shrink-0 items-center justify-center rounded-md ${
                        s.isDone
                          ? 'bg-emerald-700 text-white'
                          : s.isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {s.isDone ? (
                        <CheckCircle2 className="size-3.5" />
                      ) : (
                        <Icon className="size-3.5" />
                      )}
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Langkah {s.stepNumber}
                    </span>
                  </div>

                  {s.isDone ? (
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Selesai
                    </span>
                  ) : s.isActive ? (
                    <span className="text-xs font-semibold text-primary">Sedang Berjalan</span>
                  ) : null}
                </div>

                <div className="mt-0.5 flex flex-col gap-0.5">
                  <h4 className="text-xs font-semibold leading-snug text-foreground">{s.title}</h4>
                  <p className="text-xs leading-snug text-muted-foreground">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Certificate Ready Action Callout */}
        {currentStep === 3 &&
          (() => {
            const retention = getCertificateRetentionState({
              hasActiveFile,
              fileExpiresAt,
              fileDeletedAt,
              generatedAt,
            });
            return (
              <div className="flex w-full min-w-0 flex-col items-stretch justify-between gap-3 overflow-hidden rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 @2xl/main:flex-row @2xl/main:items-center">
                <div className="flex w-full min-w-0 flex-1 items-start gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-emerald-700 text-white">
                    <Award className="size-4" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
                      <span className="min-w-0 font-mono text-xs font-semibold break-all text-emerald-950 dark:text-emerald-100">
                        Nomor Sertifikat: {certificateNumber}
                      </span>
                      <CertificateRetentionCountdown
                        variant="compact"
                        hasActiveFile={hasActiveFile}
                        fileExpiresAt={fileExpiresAt}
                        fileDeletedAt={fileDeletedAt}
                        generatedAt={generatedAt}
                      />
                    </div>
                    <p className="min-w-0 text-xs leading-relaxed break-words text-emerald-800 dark:text-emerald-300">
                      Disahkan via QR Elektronik SIMAD
                      {verificationToken ? (
                        <>
                          {' · Kode: '}
                          <span className="font-mono break-all">{verificationToken}</span>
                        </>
                      ) : null}
                      {generatedAt
                        ? ` · Terbit ${new Date(generatedAt).toLocaleDateString('id-ID')}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex w-full min-w-0 shrink-0 flex-wrap gap-2 @2xl/main:w-auto">
                  {verificationToken && (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="min-h-9 flex-1 text-xs @2xl/main:flex-none pointer-coarse:min-h-11"
                    >
                      <Link
                        href={buildPublicVerifyPath(
                          verificationToken,
                          hidePreviewLink ? '/intern/certificate' : '/intern/dashboard',
                        )}
                      >
                        Verifikasi QR <ExternalLink className="ml-1 size-3.5" />
                      </Link>
                    </Button>
                  )}
                  {!hidePreviewLink && (
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="min-h-9 flex-1 text-xs @2xl/main:flex-none pointer-coarse:min-h-11"
                    >
                      <Link href="/intern/certificate">
                        Lihat Pratinjau <ChevronRight className="ml-1 size-3.5" />
                      </Link>
                    </Button>
                  )}
                  {onDownload &&
                    (retention.isLocked ? (
                      <Badge
                        variant="outline"
                        className="inline-flex min-h-9 max-w-full items-center justify-center gap-1.5 border-rose-500/30 bg-rose-500/12 px-3 text-center text-xs font-semibold whitespace-normal text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300"
                      >
                        <Lock className="size-3.5 shrink-0" />
                        Unduh Terkunci (&gt;15 Hari)
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={onDownload}
                        disabled={isDownloading}
                        className="min-h-9 w-full gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800 @2xl/main:w-auto pointer-coarse:min-h-11"
                      >
                        <Download className="size-3.5" />
                        {isDownloading ? 'Mengunduh...' : 'Unduh PDF'}
                      </Button>
                    ))}
                </div>
              </div>
            );
          })()}
      </div>
    </Card>
  );
}
