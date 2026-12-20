'use client';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import type { ReceptionistFormType } from '@/components/organisms/receptionist/ReceptionistFormDialog';
import { ReceptionistDetailSection } from '@/components/page/hr/ReceptionistDetailSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useApi } from '@/hooks/useService/useApi';
import type { UpdateReceptionistBody } from '@/types/api/receptionist.types';
import { AlertCircle, ArrowLeft, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

export default function ReceptionistDetailContainer({
  receptionistId,
}: {
  receptionistId: string;
}) {
  const router = useRouter();
  const api = useApi();
  const ns = useAppNameSpace();

  const [formOpen, setFormOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState<ReceptionistFormType>({
    fullName: '',
    email: '',
    officeId: '',
    password: '',
    isActive: true,
    emailVerified: false,
  });

  const detail = api.receptionist.query.detail(
    { receptionistId },
    { enabled: Boolean(receptionistId) },
  );
  const offices = api.office.query.list({ limit: 100 });
  const userActivity = api.auditLog.query.userActivity({ userId: receptionistId }, undefined, {
    enabled: Boolean(receptionistId),
  });

  const updateMutation = api.receptionist.mutate.update();
  const deleteMutation = api.receptionist.mutate.delete();

  useEffect(() => {
    if (!formOpen || !detail.data) return;
    setShowPassword(false);
    setFormData({
      fullName: detail.data.fullName,
      email: detail.data.email,
      officeId: detail.data.officeId ?? '',
      password: '',
      isActive: detail.data.isActive,
      emailVerified: detail.data.emailVerified ?? false,
    });
  }, [detail.data, formOpen]);

  const handleSubmitForm = useCallback(async () => {
    const body: UpdateReceptionistBody = {
      fullName: formData.fullName,
      email: formData.email,
      officeId: formData.officeId,
      isActive: formData.isActive,
      emailVerified: formData.emailVerified,
    };
    if (formData.password) body.password = formData.password;
    await updateMutation.mutateAsync({
      params: { receptionistId },
      body,
    });
    setFormOpen(false);
  }, [formData, receptionistId, updateMutation]);

  const handleDelete = useCallback(async () => {
    const confirmed = await ns.alert.confirm({
      title: 'Hapus Akun Resepsionis?',
      icon: 'question',
      deskripsi:
        'Akun resepsionis akan dinonaktifkan secara permanen dan tidak bisa login kembali.',
      confirmButtonText: 'Hapus',
    });
    if (!confirmed) return;
    await deleteMutation.mutateAsync({ receptionistId });
    router.push('/hr_admin/receptionists');
  }, [deleteMutation, ns.alert, receptionistId, router]);

  if (detail.isPending) {
    return (
      <PhantomSkeleton loading>
        <div className="flex flex-col gap-6">
          <div className="h-8 w-48 rounded-lg bg-muted" />
          <div className="h-28 rounded-xl bg-muted" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="h-24 rounded-xl bg-muted" />
            <div className="h-24 rounded-xl bg-muted" />
            <div className="h-24 rounded-xl bg-muted" />
            <div className="h-24 rounded-xl bg-muted" />
          </div>
          <div className="h-64 rounded-xl bg-muted" />
        </div>
      </PhantomSkeleton>
    );
  }

  const receptionist = detail.data;
  if (detail.isError || !receptionist) {
    return (
      <div className="flex flex-col gap-4">
        <Button
          variant="outline"
          size="sm"
          asChild
          className="min-h-9 w-fit pointer-coarse:min-h-11"
        >
          <Link href="/hr_admin/receptionists">
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar Resepsionis
          </Link>
        </Button>
        <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/10 p-5 text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold">Gagal memuat detail resepsionis</p>
              <p className="mt-0.5 break-words text-xs opacity-90">
                {detail.error?.message || 'Data resepsionis tidak ditemukan atau gagal dimuat.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void detail.refetch();
            }}
            className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <ReceptionistDetailSection
      receptionist={receptionist}
      offices={offices.data ?? []}
      auditLogs={userActivity.data ?? []}
      isAuditPending={userActivity.isPending}
      isAuditError={userActivity.isError}
      auditErrorMessage={userActivity.error?.message}
      onRetryAudit={() => {
        void userActivity.refetch();
      }}
      formOpen={formOpen}
      formData={formData}
      showPassword={showPassword}
      setShowPassword={setShowPassword}
      isSavingForm={updateMutation.isPending}
      onOpenEdit={() => setFormOpen(true)}
      onCloseForm={() => setFormOpen(false)}
      onChangeForm={(partial) => setFormData((prev) => ({ ...prev, ...partial }))}
      onSubmitForm={handleSubmitForm}
      isDeleting={deleteMutation.isPending}
      onDelete={handleDelete}
    />
  );
}
