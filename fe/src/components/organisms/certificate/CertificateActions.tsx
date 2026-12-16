'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { CertificateRetentionCountdown } from '@/components/organisms/certificate/CertificateRetentionCountdown';
import {
  buildPublicVerifyPath,
  buildPublicVerifyUrl,
  getCertificateRetentionState,
} from '@/utils/certificate-retention';
import { Check, Copy, Download, ExternalLink, Lock, QrCode, Shield } from 'lucide-react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export interface CertificateActionsProps {
  certificateId: string;
  certificateNumber: string;
  verificationToken: string | null;
  generatedAt?: string | null;
  fileExpiresAt?: string | null;
  fileDeletedAt?: string | null;
  hasActiveFile?: boolean;
  isDownloading?: boolean;
  onDownload: (certificateId: string, certificateNumber: string) => void;
}

/**
 * Action buttons, QR Code pengesahan, kode pribadi, dan status retensi 15 hari PDF R2.
 */
export function CertificateActions({
  certificateId,
  certificateNumber,
  verificationToken,
  generatedAt,
  fileExpiresAt,
  fileDeletedAt,
  hasActiveFile,
  isDownloading,
  onDownload,
}: CertificateActionsProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const retention = getCertificateRetentionState({
    hasActiveFile,
    fileExpiresAt,
    fileDeletedAt,
    generatedAt,
  });

  const verifyPath = buildPublicVerifyPath(verificationToken);
  const verifyUrl = buildPublicVerifyUrl(verificationToken, origin);

  const handleCopy = async (value: string, type: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value);
      if (type === 'link') {
        setCopiedLink(true);
        toast.success('Tautan verifikasi berhasil disalin');
        window.setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        toast.success('Kode pribadi sertifikat berhasil disalin');
        window.setTimeout(() => setCopiedCode(false), 2000);
      }
    } catch {
      toast.error('Gagal menyalin ke clipboard');
    }
  };

  return (
    <Card className="min-w-0 gap-0 overflow-hidden py-0">
      <CardContent className="@container/cert-actions min-w-0 space-y-4 p-4 sm:space-y-5 @xl/main:p-6">
        <CertificateRetentionCountdown
          variant="banner"
          hasActiveFile={hasActiveFile}
          fileExpiresAt={fileExpiresAt}
          fileDeletedAt={fileDeletedAt}
          generatedAt={generatedAt}
        />

        {/* Primary Download Button (terkunci setelah 15 hari R2 retention) */}
        {retention.isLocked ? (
          <Button
            type="button"
            disabled
            size="lg"
            variant="secondary"
            className="min-h-11 h-auto w-full cursor-not-allowed gap-2 py-2.5 whitespace-normal text-center opacity-85"
          >
            <Lock className="size-4 shrink-0" />
            Unduh PDF Terkunci (Retensi 15 Hari Berakhir)
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => onDownload(certificateId, certificateNumber)}
            disabled={isDownloading}
            size="lg"
            className="min-h-11 w-full"
          >
            {isDownloading ? (
              <>
                <div className="mr-2 size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Mengunduh...
              </>
            ) : (
              <>
                <Download className="mr-2 size-4" />
                Unduh Sertifikat PDF
              </>
            )}
          </Button>
        )}

        {/* QR Pengesahan & Kode Pribadi Permanen */}
        <div className="space-y-4 border-t pt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="size-4 shrink-0 text-emerald-600" />
            <span className="font-semibold text-foreground">
              QR Code Pengesahan & Kode Pribadi (Aktif Permanen)
            </span>
          </div>

          {verificationToken ? (
            <div className="flex min-w-0 flex-col items-center gap-4 overflow-hidden rounded-xl border bg-muted/30 p-4 @[440px]/cert-actions:flex-row @[440px]/cert-actions:items-start">
              <div className="shrink-0 rounded-xl border bg-white p-2.5 shadow-2xs">
                <QRCodeSVG
                  value={verifyUrl}
                  size={108}
                  level="M"
                  includeMargin={false}
                  fgColor="#0f172a"
                  bgColor="#ffffff"
                />
              </div>
              <div className="w-full min-w-0 flex-1 space-y-2.5 text-center @[440px]/cert-actions:text-left">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Kode Pribadi Sertifikat:</p>
                  <div className="mt-1 flex min-w-0 flex-wrap items-center justify-center gap-2 @[440px]/cert-actions:justify-start">
                    <code className="max-w-full rounded-md border bg-background px-2.5 py-1.5 font-mono text-sm font-bold break-all text-primary">
                      {verificationToken}
                    </code>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-9 shrink-0 px-2.5 text-xs pointer-coarse:min-h-11"
                      onClick={() => void handleCopy(verificationToken, 'code')}
                    >
                      {copiedCode ? (
                        <>
                          <Check className="mr-1 size-3.5 text-emerald-600" />
                          Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="mr-1 size-3.5" />
                          Salin Kode
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  Pindai QR pada sertifikat PDF atau bagikan tautan di bawah untuk memverifikasi
                  keaslian tanpa memerlukan file PDF.
                </p>

                <div className="flex min-w-0 flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-9 h-auto flex-1 basis-[170px] py-2 whitespace-normal text-center pointer-coarse:min-h-11"
                    onClick={() => void handleCopy(verifyUrl, 'link')}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="mr-1.5 size-3.5 shrink-0 text-emerald-600" />
                        Tautan Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="mr-1.5 size-3.5 shrink-0" />
                        Salin Tautan Verifikasi
                      </>
                    )}
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-9 h-auto flex-1 basis-[170px] py-2 whitespace-normal text-center pointer-coarse:min-h-11"
                  >
                    <Link href={verifyPath} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-1.5 size-3.5 shrink-0" />
                      Buka Halaman Verifikasi
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
              <QrCode className="size-4 shrink-0" />
              Kode verifikasi QR sedang disiapkan.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
