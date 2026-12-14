'use client';

import { Button } from '@/components/atoms/button';
import {
  OfficeFormCard,
  type OfficeFormValues,
} from '@/components/organisms/office/OfficeFormCard';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, ArrowLeft, Loader2, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { toast } from 'sonner';

export default function EditOfficeContainer() {
  const router = useRouter();
  const params = useParams();
  const officeId = String(params.id);
  const api = useApi();

  const officeQuery = api.office.query.detail({ officeId });
  const departmentsQuery = api.department.query.list({ limit: 100 });
  const updateMutation = api.office.mutate.update();

  const handleSave = useCallback(
    async (values: OfficeFormValues) => {
      try {
        const body = {
          name: values.name.trim(),
          address: values.address.trim() || undefined,
          latitude: Number(values.latitude),
          longitude: Number(values.longitude),
          radiusMeter: Number(values.radiusMeter),
          departmentIds: values.departmentIds,
          attendanceSetting: {
            checkInStart: values.attendanceSetting.checkInStart,
            checkInEnd: values.attendanceSetting.checkInEnd,
            checkOutStart: values.attendanceSetting.checkOutStart,
            checkOutEnd: values.attendanceSetting.checkOutEnd,
            lateAfter: values.attendanceSetting.lateAfter,
            allowWeekend: values.attendanceSetting.allowWeekend,
          },
        };

        await updateMutation.mutateAsync({
          params: { officeId },
          body: body as any,
        });
        toast.success(`Perubahan kantor ${values.name} berhasil disimpan.`);
        router.push(`/hr_admin/offices/${officeId}`);
      } catch (err: any) {
        toast.error(err?.message || 'Gagal menyimpan perubahan kantor');
      }
    },
    [officeId, router, updateMutation],
  );

  if (officeQuery.isPending) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Memuat data kantor & jadwal absensi...</p>
      </div>
    );
  }

  if (officeQuery.isError || !officeQuery.data) {
    return (
      <div className="flex flex-col gap-4">
        <Button
          variant="outline"
          size="sm"
          asChild
          className="min-h-9 w-fit pointer-coarse:min-h-11"
        >
          <Link href="/hr_admin/offices">
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar Kantor
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <h4 className="font-semibold">Kantor tidak ditemukan</h4>
              <p className="mt-0.5 break-words text-xs opacity-90">
                {officeQuery.error?.message || 'Data kantor tidak dapat dimuat atau telah dihapus.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void officeQuery.refetch();
            }}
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
    <OfficeFormCard
      initialData={officeQuery.data}
      departments={departmentsQuery.data ?? []}
      departmentsPending={departmentsQuery.isPending}
      departmentsError={departmentsQuery.isError}
      departmentsErrorMessage={departmentsQuery.error?.message}
      onRetryDepartments={() => {
        void departmentsQuery.refetch();
      }}
      isSaving={updateMutation.isPending}
      onSave={handleSave}
    />
  );
}
