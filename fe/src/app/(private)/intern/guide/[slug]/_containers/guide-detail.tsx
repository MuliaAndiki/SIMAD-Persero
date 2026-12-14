'use client';

import { Button } from '@/components/atoms/button';
import { GuideDetailSection } from '@/components/page/guide/GuideDetailSection';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, ArrowLeft, Loader2, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

export default function InternGuideDetailContainer() {
  const params = useParams<{ slug: string }>();
  const slug = String(params.slug);
  const api = useApi();

  const detailQuery = api.guide.query.detail(slug);

  if (detailQuery.isPending) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Memuat detail panduan...</p>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="min-h-9 w-fit pointer-coarse:min-h-11"
        >
          <Link href="/intern/guide">
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar Panduan
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <h4 className="font-semibold">Panduan tidak ditemukan</h4>
              <p className="mt-0.5 break-words text-xs opacity-90">
                {detailQuery.error?.message ||
                  'Data panduan tidak dapat dimuat atau telah dihapus.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void detailQuery.refetch()}
            className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        </div>
      </div>
    );
  }

  return <GuideDetailSection guide={detailQuery.data} backHref="/intern/guide" />;
}
