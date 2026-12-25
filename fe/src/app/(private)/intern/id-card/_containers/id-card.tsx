'use client';

import { IdCardPreviewDialog } from '@/components/organisms/id-card/IdCardPreviewDialog';
import { IdCardSection } from '@/components/page/intern/IdCardSection';
import { useApi } from '@/hooks/useService/useApi';
import type { IdCardPrintLayoutMode } from '@/types/api/id-card.types';
import {
  DEFAULT_ID_CARD_BACK_FIELDS,
  DEFAULT_ID_CARD_FRONT_FIELDS,
  type IdCardPreviewData,
} from '@/utils/id-card-layout';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

interface CachedPdfPreview {
  url: string;
  fileName: string;
}

function extractFilenameFromHeader(disposition: string | null, fallback: string): string {
  if (!disposition?.includes('filename=')) return fallback;
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return match?.[1]?.trim() || fallback;
}

export default function InternIdCardContainer() {
  const api = useApi();
  const myIdCardQuery = api.idCard.query.my();
  const downloadMineMutation = api.idCard.mutate.downloadMine();

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLayoutMode, setPreviewLayoutMode] = useState<IdCardPrintLayoutMode>('card');
  const [pdfCache, setPdfCache] = useState<
    Partial<Record<IdCardPrintLayoutMode, CachedPdfPreview>>
  >({});
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const pdfCacheRef = useRef(pdfCache);
  pdfCacheRef.current = pdfCache;
  const activeRequestIdRef = useRef(0);

  // Fingerprint data profil & template/layout agar cache PDF otomatis dibersihkan saat data berubah
  const dataFingerprint = useMemo(() => {
    const d = myIdCardQuery.data;
    if (!d) return '';
    return JSON.stringify({
      canDownload: d.canDownload,
      profile: d.profile,
      setting: d.setting,
    });
  }, [myIdCardQuery.data]);
  const lastFingerprintRef = useRef<string>('');

  // Bersihkan seluruh Object URL saat unmount
  useEffect(() => {
    return () => {
      for (const entry of Object.values(pdfCacheRef.current)) {
        if (entry?.url) URL.revokeObjectURL(entry.url);
      }
    };
  }, []);

  const loadPreviewPdf = useCallback(
    async (mode: IdCardPrintLayoutMode, forceReload = false) => {
      if (!forceReload && pdfCacheRef.current[mode]) {
        // Batalkan request mode sebelumnya yang mungkin masih berjalan agar spinner bersih
        activeRequestIdRef.current += 1;
        setIsLoadingPdf(false);
        setPdfError(null);
        return;
      }

      const requestId = ++activeRequestIdRef.current;
      setIsLoadingPdf(true);
      setPdfError(null);

      try {
        const response = await downloadMineMutation.mutateAsync({
          layout: mode,
          disposition: 'inline',
          silentError: true,
        });

        const fallbackName =
          mode === 'a4' ? 'ID-Card-Peserta-Magang-A4.pdf' : 'ID-Card-Peserta-Magang.pdf';
        const fileName = extractFilenameFromHeader(
          response.headers.get('content-disposition'),
          fallbackName,
        );

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);

        if (requestId !== activeRequestIdRef.current) {
          URL.revokeObjectURL(url);
          return;
        }

        setPdfCache((prev) => {
          const oldUrl = prev[mode]?.url;
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          return { ...prev, [mode]: { url, fileName } };
        });
      } catch (error) {
        if (requestId !== activeRequestIdRef.current) return;
        const message =
          error instanceof Error && error.message
            ? error.message
            : 'Gagal memuat pratinjau PDF ID Card. Silakan coba lagi.';
        setPdfError(message);
      } finally {
        if (requestId === activeRequestIdRef.current) {
          setIsLoadingPdf(false);
        }
      }
    },
    [downloadMineMutation],
  );

  // Invalidasi cache Blob PDF ketika profil/foto/template/layout peserta berubah di server
  useEffect(() => {
    if (!dataFingerprint) return;
    if (lastFingerprintRef.current && lastFingerprintRef.current !== dataFingerprint) {
      activeRequestIdRef.current += 1;
      for (const entry of Object.values(pdfCacheRef.current)) {
        if (entry?.url) URL.revokeObjectURL(entry.url);
      }
      pdfCacheRef.current = {};
      setPdfCache({});
      setPdfError(null);
      if (previewOpen && myIdCardQuery.data?.canDownload) {
        void loadPreviewPdf(previewLayoutMode, true);
      }
    }
    lastFingerprintRef.current = dataFingerprint;
  }, [
    dataFingerprint,
    previewOpen,
    previewLayoutMode,
    myIdCardQuery.data?.canDownload,
    loadPreviewPdf,
  ]);

  const handleOpenPreview = (layout: IdCardPrintLayoutMode) => {
    setPreviewLayoutMode(layout);
    setPreviewOpen(true);
    if (myIdCardQuery.data?.canDownload) {
      void loadPreviewPdf(layout);
    }
  };

  const handleChangeLayoutMode = (mode: IdCardPrintLayoutMode) => {
    setPreviewLayoutMode(mode);
    if (myIdCardQuery.data?.canDownload) {
      void loadPreviewPdf(mode);
    }
  };

  const handleConfirmDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      // Request dengan disposition=attachment agar audit log ID_CARD_DOWNLOAD tercatat & PDF selalu terbaru
      const response = await downloadMineMutation.mutateAsync({
        layout: previewLayoutMode,
        disposition: 'attachment',
        silentError: true,
      });
      const fallbackName =
        previewLayoutMode === 'a4' ? 'ID-Card-Peserta-Magang-A4.pdf' : 'ID-Card-Peserta-Magang.pdf';
      const fileName = extractFilenameFromHeader(
        response.headers.get('content-disposition'),
        pdfCache[previewLayoutMode]?.fileName ?? fallbackName,
      );
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);

      toast.success('ID Card berhasil diunduh. Periksa folder Download Anda.', {
        duration: 4000,
      });
    } catch {
      // Fallback ke blob pratinjau yang sudah ter-cache bila koneksi terganggu sesaat
      const cached = pdfCache[previewLayoutMode];
      if (!cached?.url) {
        toast.error('Gagal mengunduh PDF ID Card. Silakan coba lagi.');
        return;
      }
      const link = document.createElement('a');
      link.href = cached.url;
      link.setAttribute('download', cached.fileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      toast.success('ID Card berhasil diunduh dari pratinjau tersimpan.', {
        duration: 4000,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const data = myIdCardQuery.data;
  const frontLayout = data?.setting.frontLayout?.length
    ? data.setting.frontLayout
    : DEFAULT_ID_CARD_FRONT_FIELDS;
  const backLayout =
    data?.setting.backLayout !== undefined ? data.setting.backLayout : DEFAULT_ID_CARD_BACK_FIELDS;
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

  const activeCachedPdf = pdfCache[previewLayoutMode];
  const defaultFileName =
    previewLayoutMode === 'a4' ? 'ID-Card-Peserta-Magang-A4.pdf' : 'ID-Card-Peserta-Magang.pdf';

  return (
    <>
      <IdCardSection
        state={{
          isPending: myIdCardQuery.isPending && !myIdCardQuery.data,
          isError: myIdCardQuery.isError && !myIdCardQuery.data,
          errorMessage:
            myIdCardQuery.error instanceof Error ? myIdCardQuery.error.message : undefined,
          data: myIdCardQuery.data,
          isPreparingPreview: isLoadingPdf && !previewOpen,
          isRefreshing: myIdCardQuery.isFetching && !myIdCardQuery.isPending,
        }}
        service={{
          onOpenPreview: handleOpenPreview,
          onRetry: () => {
            void myIdCardQuery.refetch();
          },
          onRefresh: () => {
            void myIdCardQuery.refetch();
          },
        }}
      />

      {previewData && data && (
        <IdCardPreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          layoutMode={previewLayoutMode}
          onChangeLayoutMode={handleChangeLayoutMode}
          canDownload={data.canDownload}
          lockedReason={data.reason}
          pdfUrl={activeCachedPdf?.url ?? null}
          pdfFileName={activeCachedPdf?.fileName ?? defaultFileName}
          isLoadingPdf={isLoadingPdf}
          isDownloading={isDownloading}
          pdfError={pdfError}
          onRetryPdf={() => {
            void loadPreviewPdf(previewLayoutMode, true);
          }}
          onConfirmDownload={() => void handleConfirmDownload()}
          frontTemplateUrl={data.setting.frontTemplateUrl}
          backTemplateUrl={data.setting.backTemplateUrl}
          frontLayout={frontLayout}
          backLayout={backLayout}
          previewData={previewData}
        />
      )}
    </>
  );
}
