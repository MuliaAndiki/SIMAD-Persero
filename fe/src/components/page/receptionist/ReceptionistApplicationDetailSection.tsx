'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { ApplicationDetailField } from '@/components/organisms/application/ApplicationDetailField';
import { ApplicationStatusBadge } from '@/components/organisms/application/ApplicationStatusBadge';
import {
  DOCUMENT_LABELS,
  DocumentPreview,
} from '@/components/organisms/application/DocumentPreview';
import type { ApplicationResponse } from '@/types/api/application.types';
import { AlertCircle, ArrowLeft, FileText, Loader2, RotateCcw } from 'lucide-react';
import Link from 'next/link';

export interface ReceptionistApplicationDetailSectionProps {
  application?: ApplicationResponse;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function ReceptionistApplicationDetailSection({
  application,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: ReceptionistApplicationDetailSectionProps) {
  if (isPending) {
    return (
      <section className="flex flex-col gap-6">
        <Card className="flex items-center justify-center gap-2 p-8">
          <Loader2 className="size-6 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Memuat detail pengajuan...</span>
        </Card>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat detail pengajuan</p>
              <p className="break-words opacity-90">{errorMessage}</p>
            </div>
          </div>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
        <Button asChild variant="outline" className="w-fit min-h-9 pointer-coarse:min-h-11">
          <Link href="/receptionist/applications">
            <ArrowLeft className="mr-2 size-4" />
            Kembali
          </Link>
        </Button>
      </section>
    );
  }

  if (!application) {
    return (
      <section className="flex flex-col gap-6">
        <Card className="flex flex-col items-center justify-center gap-2 p-8 text-center text-muted-foreground">
          <FileText className="size-8 opacity-40" />
          <p className="text-sm font-medium">Data pengajuan tidak ditemukan.</p>
        </Card>
        <Button asChild variant="outline" className="w-fit min-h-9 pointer-coarse:min-h-11">
          <Link href="/receptionist/applications">
            <ArrowLeft className="mr-2 size-4" />
            Kembali
          </Link>
        </Button>
      </section>
    );
  }

  const documents = (application.documents ?? []).filter((d) => d.file?.url);

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Header */}
      <header className="flex flex-col gap-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 w-fit min-h-9 pointer-coarse:min-h-11"
        >
          <Link href="/receptionist/applications">
            <ArrowLeft className="mr-2 size-4" />
            Kembali ke Daftar
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-2 sm:items-center">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">
              Detail Pengajuan Magang
            </h1>
            {application.applicationNumber && (
              <p className="break-all text-xs sm:text-sm text-muted-foreground">
                Nomor: {application.applicationNumber}
              </p>
            )}
          </div>
          <div className="shrink-0">
            <ApplicationStatusBadge status={application.status} />
          </div>
        </div>
      </header>

      {/* Personal Information */}
      <Card className="flex flex-col gap-3.5 p-4 sm:gap-4 sm:p-6">
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Informasi Peserta</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <ApplicationDetailField
            label="Nama Lengkap"
            value={application.internProfile?.user?.fullName}
          />
          <ApplicationDetailField
            label="Surel"
            value={application.internProfile?.user?.email}
            valueClassName="break-all"
          />
          <ApplicationDetailField
            label="Nomor Telepon"
            value={application.internProfile?.phone}
            valueClassName="break-all"
          />
          <ApplicationDetailField
            label="NIM/NPM"
            value={application.internProfile?.studentNumber}
            valueClassName="break-all"
          />
          <ApplicationDetailField
            label="Institusi"
            value={application.internProfile?.institution?.name}
          />
          <ApplicationDetailField
            label="Jurusan/Prodi"
            value={application.internProfile?.major?.name}
          />
        </div>
      </Card>

      {/* Internship Details */}
      <Card className="flex flex-col gap-3.5 p-4 sm:gap-4 sm:p-6">
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Detail Magang</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <ApplicationDetailField
            label="Tanggal Mulai"
            value={
              application.requestedStartDate
                ? new Date(application.requestedStartDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : undefined
            }
          />
          <ApplicationDetailField
            label="Tanggal Selesai"
            value={
              application.requestedEndDate
                ? new Date(application.requestedEndDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : undefined
            }
          />
          <ApplicationDetailField
            label="Lokasi Kantor"
            value={application.officeLocation?.name || '-'}
          />
          <ApplicationDetailField
            label="Departemen"
            value={
              application.internship?.department?.name ||
              (application.status === 'APPROVED' ? '-' : 'Belum Ditentukan (Menunggu Persetujuan)')
            }
          />
        </div>
        {application.motivation && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-foreground">Motivasi</span>
            <p className="break-words rounded-lg bg-muted/50 p-3 text-sm text-foreground">
              {application.motivation}
            </p>
          </div>
        )}
      </Card>

      {/* Documents */}
      <Card className="flex flex-col gap-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-foreground">Dokumen Pelamar</h2>
        {documents.length > 0 ? (
          <div className="flex flex-col gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              Dokumen Pelamar ({documents.length})
            </span>
            {documents.map((doc) => (
              <DocumentPreview
                key={doc.id}
                subtitle={DOCUMENT_LABELS[doc.type] ?? doc.type}
                file={doc.file!}
              />
            ))}
          </div>
        ) : application.introductionLetterFile?.url ? (
          <DocumentPreview
            subtitle="Surat Pengantar Universitas"
            file={application.introductionLetterFile}
          />
        ) : (
          <p className="rounded-lg border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
            Belum ada dokumen yang dilampirkan pelamar.
          </p>
        )}
      </Card>

      {/* Review Information (if reviewed) */}
      {application.reviewedAt && (
        <Card className="flex flex-col gap-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-foreground">Informasi Review</h2>
          <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-2">
            <ApplicationDetailField
              label="Direview Oleh"
              value={application.reviewedBy?.fullName}
            />
            <ApplicationDetailField
              label="Tanggal Review"
              value={
                application.reviewedAt
                  ? new Date(application.reviewedAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : undefined
              }
            />
          </div>
          {application.rejectionReason && (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">Alasan Penolakan</span>
              <p className="break-words rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                {application.rejectionReason}
              </p>
            </div>
          )}
        </Card>
      )}
    </section>
  );
}
