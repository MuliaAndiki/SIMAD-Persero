'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { QuotaFormCard, type QuotaFormValues } from '@/components/organisms/quota/QuotaFormCard';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, ArrowLeft, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';

export default function EditQuotaContainer() {
  const params = useParams();
  const router = useRouter();
  const id = String(params?.id || '');
  const api = useApi();

  const quotaQuery = api.quota.query.detail(id);
  const officesQuery = api.office.query.list();
  const departmentsQuery = api.department.query.list();
  const updateMutation = api.quota.mutate.update();

  const isLoading = quotaQuery.isPending || officesQuery.isPending || departmentsQuery.isPending;
  const isError =
    quotaQuery.isError || officesQuery.isError || departmentsQuery.isError || !quotaQuery.data;

  const handleSave = async (values: QuotaFormValues) => {
    try {
      await updateMutation.mutateAsync({
        id,
        body: {
          totalCapacity: values.totalCapacity,
          notes: values.notes || undefined,
          isActive: values.isActive,
          allocations: values.allocations,
        },
      });

      toast.success('Alokasi kuota kantor & departemen berhasil diperbarui');
      router.push(`/hr_admin/quotas/${id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui kuota kantor';
      toast.error(msg);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <TableLoader label="Memuat data kuota kantor..." />
      </Card>
    );
  }

  if (isError || !quotaQuery.data) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold">Gagal memuat data kuota kantor</p>
            <p className="break-words text-xs opacity-90">
              {quotaQuery.error?.message ||
                officesQuery.error?.message ||
                departmentsQuery.error?.message ||
                'Data kuota kantor tidak ditemukan atau referensi departemen gagal dimuat.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/hr_admin/quotas">
              <ArrowLeft className="mr-1.5 size-3.5" />
              Kembali ke Daftar
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void quotaQuery.refetch();
              void officesQuery.refetch();
              void departmentsQuery.refetch();
            }}
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        </div>
      </div>
    );
  }

  return (
    <QuotaFormCard
      key={`${quotaQuery.data.id}-${departmentsQuery.data?.length ?? 0}`}
      initialData={quotaQuery.data}
      offices={officesQuery.data ?? []}
      departments={departmentsQuery.data ?? []}
      isSaving={updateMutation.isPending}
      onSave={handleSave}
    />
  );
}
