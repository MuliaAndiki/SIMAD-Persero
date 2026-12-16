import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { CertificateActions } from '@/components/organisms/certificate/CertificateActions';
import { CertificateEmpty } from '@/components/organisms/certificate/CertificateEmpty';
import { CertificatePreview } from '@/components/organisms/certificate/CertificatePreview';
import { CertificateStatusTracker } from '@/components/organisms/certificate/CertificateStatusTracker';
import type { CertificateResponse } from '@/types/api/certificate.types';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export interface CertificateSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  certificates: CertificateResponse[];
  internshipStatus?: string | null;
  isDownloading?: boolean;
}

export interface CertificateSectionService {
  onDownload: (certificateId: string, certificateNumber: string) => void;
  onRetry?: () => void;
}

export interface CertificateSectionProps {
  state: CertificateSectionState;
  service: CertificateSectionService;
}

function CertificateLoading() {
  return (
    <PhantomSkeleton loading>
      <div className="grid grid-cols-1 gap-4 sm:gap-6 @3xl/main:grid-cols-2">
        <Card className="py-0">
          <CardContent className="p-4 sm:p-6">
            <div className="h-72 rounded-lg bg-muted sm:h-96" />
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4 sm:p-6">
            <div className="h-56 rounded-lg bg-muted sm:h-64" />
          </CardContent>
        </Card>
      </div>
    </PhantomSkeleton>
  );
}

function CertificateError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-medium text-destructive">Gagal memuat sertifikat</p>
          <p className="break-words text-muted-foreground">
            {message ?? 'Silakan muat ulang halaman untuk mencoba lagi.'}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
        >
          <RotateCcw className="mr-1.5 size-3.5" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

export function CertificateSection({ state, service }: CertificateSectionProps) {
  const certificate = state.certificates[0]; // Get first (should only be one per intern)

  return (
    <section className="flex min-w-0 flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Sertifikat Elektronik</h1>
        <p className="text-sm text-muted-foreground">
          Unduh dan verifikasi sertifikat kelulusan magang Anda secara digital.
        </p>
      </header>

      {/* 4-Step Certificate Status Stepper Tracker */}
      <CertificateStatusTracker
        internshipStatus={state.internshipStatus}
        certificateNumber={certificate?.certificateNumber}
        verificationToken={certificate?.verificationToken}
        generatedAt={certificate?.generatedAt}
        fileExpiresAt={certificate?.fileExpiresAt}
        fileDeletedAt={certificate?.fileDeletedAt}
        hasActiveFile={certificate?.hasActiveFile}
        hasCertificate={!!certificate}
        certificateId={certificate?.id}
        hidePreviewLink
        onDownload={() => {
          if (certificate) {
            service.onDownload(certificate.id, certificate.certificateNumber);
          }
        }}
        isDownloading={state.isDownloading}
      />

      {state.isPending ? (
        <CertificateLoading />
      ) : state.isError ? (
        <CertificateError message={state.errorMessage} onRetry={service.onRetry} />
      ) : !certificate ? (
        <CertificateEmpty
          internshipStatus={state.internshipStatus}
          onDownload={() => service.onDownload('', '')}
          isDownloading={state.isDownloading}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 @3xl/main:grid-cols-2">
          {/* Mobile-first: Aksi Unduh & QR tampil duluan di layar kecil */}
          <div className="min-w-0 order-1 @3xl/main:order-2">
            <CertificateActions
              certificateId={certificate.id}
              certificateNumber={certificate.certificateNumber}
              verificationToken={certificate.verificationToken}
              generatedAt={certificate.generatedAt}
              fileExpiresAt={certificate.fileExpiresAt}
              fileDeletedAt={certificate.fileDeletedAt}
              hasActiveFile={certificate.hasActiveFile}
              isDownloading={state.isDownloading}
              onDownload={service.onDownload}
            />
          </div>

          <div className="min-w-0 order-2 @3xl/main:order-1">
            <CertificatePreview certificate={certificate} />
          </div>
        </div>
      )}
    </section>
  );
}
