'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { Check, Download, ExternalLink, Shield } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

export interface CertificateActionsProps {
  certificateId: string;
  certificateNumber: string;
  verificationToken: string;
  isDownloading?: boolean;
  onDownload: (certificateId: string, certificateNumber: string) => void;
}

/**
 * Action buttons for certificate (download, verify, etc.)
 */
export function CertificateActions({
  certificateId,
  certificateNumber,
  verificationToken,
  isDownloading,
  onDownload,
}: CertificateActionsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyVerifyLink = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const verifyUrl = `${origin}/verify/${verificationToken}`;
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      toast.success('Tautan verifikasi berhasil disalin ke clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Gagal menyalin tautan verifikasi');
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-4 @xl/main:p-6">
        {/* Primary Download Button */}
        <Button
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

        {/* Verification Section */}
        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="size-4 shrink-0" />
            <span className="font-medium">Verifikasi Keaslian</span>
          </div>

          <div className="space-y-2 rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Kode Verifikasi:</p>
            <code className="block rounded border bg-background px-3 py-2 font-mono text-xs break-all">
              {verificationToken}
            </code>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-10 w-full pointer-coarse:min-h-11"
            onClick={() => {
              void handleCopyVerifyLink();
            }}
          >
            {copied ? (
              <>
                <Check className="mr-2 size-3.5 text-emerald-600" />
                Tautan Disalin
              </>
            ) : (
              <>
                <ExternalLink className="mr-2 size-3.5" />
                Salin Tautan Verifikasi
              </>
            )}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Gunakan kode di atas untuk memverifikasi keaslian sertifikat
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
