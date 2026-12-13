'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import { QuotaFormCard, type QuotaFormValues } from '@/components/organisms/quota/QuotaFormCard';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, ArrowLeft, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export default function CreateQuotaContainer() {
  const router = useRouter();
  const api = useApi();

  const officesQuery = api.office.query.list();
  const departmentsQuery = api.department.query.list();
  const createMutation = api.quota.mutate.create();

  const isLoading = officesQuery.isPending || departmentsQuery.isPending;
  const isError = officesQuery.isError || departmentsQuery.isError;

  const handleSave = async (values: QuotaFormValues) => {
    try {
      await createMutation.mutateAsync({
        officeLocationId: values.officeLocationId,
        totalCapacity: values.totalCapacity,
        notes: values.notes || undefined,
        isActive: values.isActive,
        allocations: values.allocations,
      });

      toast.success('Master kuota kantor & alokasi bidang berhasil dibuat');
      router.push('/hr_admin/quotas');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat kuota kantor';
      toast.error(msg);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <TableLoader label="Memuat daftar kantor dan departemen..." />
      </Card>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold">Gagal memuat referensi kantor dan departemen</p>
            <p className="break-words text-xs opacity-90">
              {officesQuery.error?.message ||
                departmentsQuery.error?.message ||
                'Silakan coba muat ulang untuk melanjutkan pembuatan kuota.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/hr_admin/quotas">
              <ArrowLeft className="mr-1.5 size-3.5" />
              Kembali
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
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
      key={`${officesQuery.data?.length ?? 0}-${departmentsQuery.data?.length ?? 0}`}
      offices={officesQuery.data ?? []}
      departments={departmentsQuery.data ?? []}
      isSaving={createMutation.isPending}
      onSave={handleSave}
    />
  );
}
