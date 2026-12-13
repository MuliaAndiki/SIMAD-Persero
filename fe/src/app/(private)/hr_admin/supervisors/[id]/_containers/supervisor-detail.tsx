'use client';

import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { SupervisorAssignInternDialog } from '@/components/organisms/supervisor/SupervisorAssignInternDialog';
import { SupervisorAssignmentsTable } from '@/components/organisms/table/SupervisorAssignmentsTable';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useApi } from '@/hooks/useService/useApi';
import { AlertCircle, ArrowLeft, RotateCcw, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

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

  const detailParams = { supervisorId };
  const detail = api.supervisor.query.detail(detailParams);
  const approvedApplications = api.application.query.list({
    status: 'APPROVED',
    limit: 100,
  });

  const assign = api.supervisor.mutate.assign();
  const removeAssignment = api.supervisor.mutate.removeAssignment();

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
          'Intern akan dilepas dari bimbingan supervisor ini. Supervisor dapat di-assign ulang kapan saja.',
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

  const supervisor = detail.data;
  const isRemoving = removeAssignment.isPending;

  if (detail.isPending) {
    return (
      <PhantomSkeleton loading>
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-muted" />
            <div className="flex flex-col gap-2">
              <div className="h-6 w-48 max-w-full rounded bg-muted" />
              <div className="h-4 w-64 max-w-full rounded bg-muted" />
            </div>
          </div>
          <Card className="p-6">
            <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-3">
              <div className="h-14 rounded-lg bg-muted" />
              <div className="h-14 rounded-lg bg-muted" />
              <div className="h-14 rounded-lg bg-muted" />
            </div>
          </Card>
        </div>
      </PhantomSkeleton>
    );
  }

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
        <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/5 p-5 text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold">Gagal memuat detail mentor</p>
              <p className="mt-0.5 break-words text-xs opacity-90">
                {detail.error?.message || 'Data supervisor tidak ditemukan atau gagal dimuat.'}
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

  const assignedInternshipIds = (supervisor.assignments ?? [])
    .map((a) => a.internshipId)
    .filter((id): id is string => Boolean(id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3 @xl/main:items-center">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.back()}
          aria-label="Kembali"
          className="size-10 shrink-0 pointer-coarse:size-11"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">Detail Mentor</h1>
          <p className="text-sm text-muted-foreground break-words">
            <span className="font-medium text-foreground">{supervisor.fullName}</span>
            {' · '}
            <span className="break-all">{supervisor.email}</span>
          </p>
        </div>
      </div>

      <Card className="p-4 @xl/main:p-6">
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 @xl/main:grid-cols-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Status</span>
              <Badge variant={supervisor.isActive ? 'default' : 'secondary'} className="w-fit">
                {supervisor.isActive ? 'Aktif' : 'Nonaktif'}
              </Badge>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Bimbingan Aktif</span>
              <span className="font-semibold tabular-nums">
                {supervisor.activeAssignmentsCount}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Total Penugasan</span>
              <span className="font-semibold tabular-nums">{supervisor.assignments.length}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Intern Bimbingan</h3>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenAssign}
                className="min-h-9 w-full @xl/main:w-auto pointer-coarse:min-h-11"
              >
                <UserPlus className="size-4" />
                Assign Intern
              </Button>
            </div>

            {supervisor.assignments.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-8 text-center">
                <Users className="size-6 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">
                  Belum ada intern yang dibimbing supervisor ini.
                </p>
              </div>
            ) : (
              <SupervisorAssignmentsTable
                assignments={supervisor.assignments}
                isRemoving={isRemoving}
                onRemoveAssignment={handleRemoveAssignment}
              />
            )}
          </div>
        </div>
      </Card>

      <SupervisorAssignInternDialog
        open={assignOpen}
        internshipId={internshipId}
        approvedApplications={
          approvedApplications.data?.data ??
          (Array.isArray(approvedApplications.data) ? approvedApplications.data : [])
        }
        assignedInternshipIds={assignedInternshipIds}
        isAssigning={assign.isPending}
        onInternshipIdChange={setInternshipId}
        onClose={handleCloseAssign}
        onSubmit={handleSubmitAssign}
      />
    </div>
  );
}
