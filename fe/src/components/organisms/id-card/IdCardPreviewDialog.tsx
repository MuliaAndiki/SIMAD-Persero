'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { IdCardFlipPreview } from '@/components/organisms/id-card/IdCardFlipPreview';
import type { IdCardLayoutField, IdCardPrintLayoutMode } from '@/types/api/id-card.types';
import type { IdCardPreviewData } from '@/utils/id-card-layout';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Eye,
  FileText,
  IdCard,
  Loader2,
  Printer,
  RotateCcw,
  UserPen,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export interface IdCardPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  layoutMode: IdCardPrintLayoutMode;
  onChangeLayoutMode: (mode: IdCardPrintLayoutMode) => void;
  canDownload: boolean;
  lockedReason?: string;
  pdfUrl: string | null;
  pdfFileName: string;
  isLoadingPdf: boolean;
  isDownloading?: boolean;
  pdfError: string | null;
  onRetryPdf: () => void;
  onConfirmDownload: () => void;
  frontTemplateUrl?: string | null;
  backTemplateUrl?: string | null;
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
  previewData: IdCardPreviewData;
}

/**
 * Dialog pratinjau ID Card sebelum peserta mengunduh PDF.
 * - Pada layar >= 768px (`md`), merender PDF asli di `<iframe>` (hanya di-mount saat md+).
 * - Pada layar mobile (< 768px), merender pratinjau kartu 3D + status error/loading & tautan PDF tab baru.
 */
export function IdCardPreviewDialog({
  open,
  onOpenChange,
  layoutMode,
  onChangeLayoutMode,
  canDownload,
  lockedReason,
  pdfUrl,
  pdfFileName,
  isLoadingPdf,
  isDownloading = false,
  pdfError,
  onRetryPdf,
  onConfirmDownload,
  frontTemplateUrl,
  backTemplateUrl,
  frontLayout,
  backLayout,
  previewData,
}: IdCardPreviewDialogProps) {
  const [viewMode, setViewMode] = useState<'pdf' | 'cards'>('pdf');
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(false);

  // Hanya mount <iframe> PDF ketika viewport >= 768px agar mobile tidak boros memori
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktopViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Reset tab tampilan ke PDF setiap kali dialog dibuka atau mode cetak berubah
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional reset on open/layoutMode change
  useEffect(() => {
    if (open) {
      setViewMode('pdf');
    }
  }, [open, layoutMode]);

  const showPdfFrame = canDownload && viewMode === 'pdf';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl w-[95vw] max-h-[92dvh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-4 sm:px-6 pt-5 pb-3 border-b shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Eye className="size-4 sm:size-5 text-primary shrink-0" />
                {canDownload ? 'Pratinjau PDF ID Card Sebelum Unduh' : 'Pratinjau ID Card Anda'}
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm mt-0.5">
                {canDownload
                  ? 'Periksa posisi foto, nama, NPM/NIM, dan logo kampus pada hasil cetak sebelum menyimpan file.'
                  : 'Periksa tampilan kartu Anda dari data profil saat ini.'}
              </DialogDescription>
            </div>
            {!canDownload && (
              <Badge variant="secondary" className="text-xs">
                Mode Pratinjau
              </Badge>
            )}
          </div>

          {canDownload && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
              {/* Format Switcher */}
              <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeLayoutMode('card')}
                  className={`min-h-8 pointer-coarse:min-h-10 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    layoutMode === 'card'
                      ? 'bg-background text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <IdCard className="size-3.5" />
                  <span>Kartu 55 x 85 mm (2 Hal.)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLayoutMode('a4')}
                  className={`min-h-8 pointer-coarse:min-h-10 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    layoutMode === 'a4'
                      ? 'bg-background text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Printer className="size-3.5" />
                  <span>Lembar Cetak A4</span>
                </button>
              </div>

              {/* Desktop PDF / Cards View Toggle */}
              <div className="hidden md:inline-flex items-center gap-1.5">
                <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('pdf')}
                    className={`min-h-8 px-2.5 rounded-md text-xs font-medium transition-colors ${
                      viewMode === 'pdf'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Dokumen PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    className={`min-h-8 px-2.5 rounded-md text-xs font-medium transition-colors ${
                      viewMode === 'cards'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Pratinjau Kartu
                  </button>
                </div>

                {pdfUrl && (
                  <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
                    <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="size-3.5" />
                      Tab Baru
                    </a>
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogHeader>

        {/* Scrollable Preview Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 bg-muted/20 space-y-4">
          {showPdfFrame ? (
            isDesktopViewport ? (
              /* Desktop / Tablet Real PDF Viewer */
              <div>
                {isLoadingPdf ? (
                  <div className="flex flex-col items-center justify-center gap-3 h-[54dvh] min-h-[360px] rounded-xl border bg-background text-muted-foreground">
                    <Loader2 className="size-7 animate-spin text-primary" />
                    <p className="text-sm font-medium text-foreground">
                      Menyiapkan pratinjau PDF{' '}
                      {layoutMode === 'a4' ? 'Lembar Cetak A4' : 'Kartu 55 x 85 mm'}...
                    </p>
                  </div>
                ) : pdfError ? (
                  <div className="flex flex-col items-center justify-center gap-3 h-[42dvh] min-h-[280px] rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
                    <AlertTriangle className="size-7 text-destructive" />
                    <div className="space-y-1 max-w-md">
                      <p className="text-sm font-semibold text-destructive">
                        Gagal memuat pratinjau PDF
                      </p>
                      <p className="text-xs text-muted-foreground">{pdfError}</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={onRetryPdf}>
                      <RotateCcw className="mr-1.5 size-3.5" />
                      Coba Muat Ulang
                    </Button>
                  </div>
                ) : pdfUrl ? (
                  <iframe
                    key={pdfUrl}
                    src={`${pdfUrl}#view=FitH`}
                    title={pdfFileName}
                    className="w-full h-[56dvh] min-h-[380px] rounded-xl border bg-white shadow-xs"
                  />
                ) : null}
              </div>
            ) : (
              /* Mobile Friendly Preview (<md) with full error/retry visibility */
              <div className="space-y-3">
                <IdCardFlipPreview
                  frontTemplateUrl={frontTemplateUrl}
                  backTemplateUrl={backTemplateUrl}
                  frontLayout={frontLayout}
                  backLayout={backLayout}
                  data={previewData}
                  maxWidthClassName="max-w-[300px]"
                />

                {pdfError && !isLoadingPdf && (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5 text-center">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                      <AlertTriangle className="size-4 shrink-0" />
                      <span>Gagal menyiapkan file PDF</span>
                    </div>
                    <p className="text-xs text-muted-foreground break-words">{pdfError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onRetryPdf}
                      className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
                    >
                      <RotateCcw className="mr-1.5 size-3.5" />
                      Coba Muat Ulang
                    </Button>
                  </div>
                )}

                {pdfUrl && !isLoadingPdf && !pdfError && (
                  <div className="flex justify-center">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="min-h-10 pointer-coarse:min-h-11 gap-1.5 text-xs"
                    >
                      <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="size-3.5" />
                        Buka PDF di Tab Baru
                      </a>
                    </Button>
                  </div>
                )}

                {isLoadingPdf && (
                  <p className="text-center text-xs text-muted-foreground inline-flex w-full items-center justify-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin text-primary" />
                    Menyiapkan dokumen PDF untuk diunduh...
                  </p>
                )}
              </div>
            )
          ) : (
            <div className="flex justify-center py-2">
              <IdCardFlipPreview
                frontTemplateUrl={frontTemplateUrl}
                backTemplateUrl={backTemplateUrl}
                frontLayout={frontLayout}
                backLayout={backLayout}
                data={previewData}
                maxWidthClassName="max-w-[320px] sm:max-w-[340px]"
              />
            </div>
          )}

          {/* Quick Verification Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border bg-background px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
              <span>
                Nama: <strong className="text-foreground">{previewData.fullName}</strong>
              </span>
              <span>
                NPM/NIM:{' '}
                <strong className="font-mono text-foreground">
                  {previewData.studentNumber || '-'}
                </strong>
              </span>
              {previewData.institutionName && (
                <span>
                  Kampus: <strong className="text-foreground">{previewData.institutionName}</strong>
                </span>
              )}
            </div>
            <Link
              href="/intern/profile/edit"
              onClick={() => onOpenChange(false)}
              className="text-primary hover:underline font-medium inline-flex items-center gap-1 shrink-0"
            >
              <UserPen className="size-3.5" />
              Perbaiki di Profil
            </Link>
          </div>

          {!canDownload && lockedReason && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-foreground">
              {lockedReason}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <DialogFooter className="px-4 sm:px-6 py-3 border-t bg-background shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
            <FileText className="size-3.5 shrink-0" />
            <span className="truncate max-w-[260px] font-mono">{pdfFileName}</span>
          </div>
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="min-h-10 pointer-coarse:min-h-11"
            >
              Tutup
            </Button>
            {canDownload && (
              <Button
                type="button"
                disabled={isLoadingPdf || isDownloading || !pdfUrl}
                onClick={onConfirmDownload}
                className="min-h-10 pointer-coarse:min-h-11 gap-2 font-semibold"
              >
                {isDownloading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                {isDownloading ? 'Mengunduh...' : 'Unduh PDF Sekarang'}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
