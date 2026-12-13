'use client';

import { Button } from '@/components/atoms/button';
import { GuideDetailSection } from '@/components/page/guide/GuideDetailSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, ArrowLeft, Loader2, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';

export default function HRGuideDetailContainer() {
  const params = useParams<{ slug: string }>();
  const slug = String(params.slug);
  const router = useRouter();
  const api = useApi();
  const ns = useAppNameSpace();

  const detailQuery = api.guide.query.detail(slug);
  const deleteMutation = api.guide.mutate.delete();

  const handleDelete = async () => {
    if (!detailQuery.data) return;

    const confirmed = await ns.alert.confirm({
      title: 'Hapus Panduan?',
      deskripsi: `Panduan "${detailQuery.data.title}" akan dihapus permanen dan tidak tampil lagi ke peserta magang.`,
      confirmButtonText: 'Ya, Hapus',
      icon: 'warning',
    });
    if (!confirmed) return;

    try {
      await deleteMutation.mutateAsync(detailQuery.data.id);
      toast.success('Panduan berhasil dihapus');
      router.push('/hr_admin/guides');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus panduan');
    }
  };

  if (detailQuery.isPending) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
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
          <Link href="/hr_admin/guides">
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

  return (
    <GuideDetailSection
      guide={detailQuery.data}
      backHref="/hr_admin/guides"
      onEdit={() => router.push(`/hr_admin/guides/${slug}/edit`)}
      onDelete={handleDelete}
      isDeleting={deleteMutation.isPending}
    />
  );
}
