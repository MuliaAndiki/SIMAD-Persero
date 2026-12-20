'use client';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import type { SupervisorFormType } from '@/components/organisms/supervisor/SupervisorFormDialog';
import { SupervisorDetailSection } from '@/components/page/hr/SupervisorDetailSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useApi } from '@/hooks/useService/useApi';
import type { UpdateSupervisorBody } from '@/types/api/supervisor.types';
import { AlertCircle, ArrowLeft, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

export default function SupervisorDetailContainer({
  supervisorId,
}: {
  supervisorId: string;
}) {
  const router = useRouter();
  const api = useApi();
  const ns = useAppNameSpace();

  const [assignOpen, setAssignOpen] = useState(false);
  const [internshipId, setInternshipId] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState<SupervisorFormType>({
    fullName: '',
    email: '',
    officeId: '',
    departmentId: '',
    password: '',
    isActive: true,
    emailVerified: false,
  });

  const detail = api.supervisor.query.detail({ supervisorId }, { enabled: Boolean(supervisorId) });
  const approvedApplications = api.application.query.list({
    status: 'APPROVED',
    limit: 100,
  });
  const offices = api.office.query.list({ limit: 100 });
  const userActivity = api.auditLog.query.userActivity({ userId: supervisorId }, undefined, {
    enabled: Boolean(supervisorId),
  });

  const assign = api.supervisor.mutate.assign();
  const removeAssignment = api.supervisor.mutate.removeAssignment();
  const updateSupervisor = api.supervisor.mutate.update();
  const deleteSupervisor = api.supervisor.mutate.delete();

  useEffect(() => {
    if (!formOpen || !detail.data) return;
    const departmentId = detail.data.departmentId ?? '';
    const officeId =
      detail.data.officeId ??
      offices.data?.find((o) => o.departments.some((d) => d.id === departmentId))?.id ??
      '';
    setShowPassword(false);
    setFormData({
      fullName: detail.data.fullName,
      email: detail.data.email,
      officeId,
      departmentId,
      password: '',
      isActive: detail.data.isActive,
      emailVerified: detail.data.emailVerified ?? false,
    });
  }, [detail.data, formOpen, offices.data]);

  const handleOpenAssign = useCallback(() => {
    setInternshipId('');
    setAssignOpen(true);
  }, []);

  const handleCloseAssign = useCallback(() => {
    setInternshipId('');
    setAssignOpen(false);
  }, []);

  const handleSubmitAssign = useCallback(async () => {
    if (!internshipId) return;
    await assign.mutateAsync({
      params: { supervisorId },
      body: { internshipId },
    });
    setAssignOpen(false);
    setInternshipId('');
  }, [assign, internshipId, supervisorId]);

  const handleRemoveAssignment = useCallback(
    async (assignmentId: string) => {
      const confirmed = await ns.alert.confirm({
        title: 'Lepas Penugasan?',
        icon: 'question',
        deskripsi:
          'Peserta magang akan dilepas dari bimbingan mentor ini dan dapat ditugaskan ulang kapan saja.',
        confirmButtonText: 'Lepas',
      });
      if (!confirmed) return;
      await removeAssignment.mutateAsync({
        supervisorId,
        assignmentId,
      });
    },
    [ns.alert, removeAssignment, supervisorId],
  );

  const handleSubmitForm = useCallback(async () => {
    const updateBody: UpdateSupervisorBody = {
      fullName: formData.fullName,
      email: formData.email,
      departmentId: formData.departmentId,
      officeId: formData.officeId || undefined,
      isActive: formData.isActive,
      emailVerified: formData.emailVerified,
    };
    if (formData.password) updateBody.password = formData.password;
    await updateSupervisor.mutateAsync({
      params: { supervisorId },
      body: updateBody,
    });
    setFormOpen(false);
  }, [formData, supervisorId, updateSupervisor]);

  const handleDeleteSupervisor = useCallback(async () => {
    const confirmed = await ns.alert.confirm({
      title: 'Hapus Akun Mentor?',
      icon: 'question',
      deskripsi:
        'Akun mentor akan dinonaktifkan secara permanen dan tidak dapat masuk kembali ke SIMAD.',
      confirmButtonText: 'Hapus',
    });
    if (!confirmed) return;
    await deleteSupervisor.mutateAsync({ supervisorId });
    router.push('/hr_admin/supervisors');
  }, [deleteSupervisor, ns.alert, router, supervisorId]);

  if (detail.isPending) {
    return (
      <PhantomSkeleton loading>
        <div className="flex flex-col gap-6">
          <div className="h-8 w-44 rounded-lg bg-muted" />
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

  const supervisor = detail.data;
  if (detail.isError || !supervisor) {
    return (
      <div className="flex flex-col gap-4">
        <Button
          variant="outline"
          size="sm"
          asChild
          className="min-h-9 w-fit pointer-coarse:min-h-11"
        >
          <Link href="/hr_admin/supervisors">
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar Mentor
          </Link>
        </Button>
        <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/10 p-5 text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold">Gagal memuat detail mentor</p>
              <p className="mt-0.5 break-words text-xs opacity-90">
                {detail.error?.message || 'Data mentor tidak ditemukan atau gagal dimuat.'}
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
    <SupervisorDetailSection
      supervisor={supervisor}
      offices={offices.data ?? []}
      approvedApplications={
        approvedApplications.data?.data ??
        (Array.isArray(approvedApplications.data) ? approvedApplications.data : [])
      }
      auditLogs={userActivity.data ?? []}
      isAuditPending={userActivity.isPending}
      isAuditError={userActivity.isError}
      auditErrorMessage={userActivity.error?.message}
      onRetryAudit={() => {
        void userActivity.refetch();
      }}
      assignOpen={assignOpen}
      internshipId={internshipId}
      isAssigning={assign.isPending}
      isRemoving={removeAssignment.isPending}
      onOpenAssign={handleOpenAssign}
      onCloseAssign={handleCloseAssign}
      onInternshipIdChange={setInternshipId}
      onSubmitAssign={handleSubmitAssign}
      onRemoveAssignment={handleRemoveAssignment}
      formOpen={formOpen}
      formData={formData}
      showPassword={showPassword}
      setShowPassword={setShowPassword}
      isSavingForm={updateSupervisor.isPending}
      onOpenEdit={() => setFormOpen(true)}
      onCloseForm={() => setFormOpen(false)}
      onChangeForm={(partial) => setFormData((prev) => ({ ...prev, ...partial }))}
      onSubmitForm={handleSubmitForm}
      isDeleting={deleteSupervisor.isPending}
      onDelete={handleDeleteSupervisor}
    />
  );
}
