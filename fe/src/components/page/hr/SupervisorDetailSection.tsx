'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/atoms/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/atoms/tabs';
import { StatCard } from '@/components/organisms/dashboard/StatCard';
import {
  StaffAccountSecurityCard,
  StaffActivityLogPanel,
  StaffDetailHeader,
} from '@/components/organisms/staff/StaffAccountDetailPrimitives';
import { SupervisorAssignInternDialog } from '@/components/organisms/supervisor/SupervisorAssignInternDialog';
import {
  SupervisorFormDialog,
  type SupervisorFormType,
} from '@/components/organisms/supervisor/SupervisorFormDialog';
import { SupervisorAssignmentsTable } from '@/components/organisms/table/SupervisorAssignmentsTable';
import type { ApplicationResponse } from '@/types/api/application.types';
import type { AuditLogResponse } from '@/types/api/auditLog.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { SupervisorDetailResponse } from '@/types/api/supervisor.types';
import {
  Briefcase,
  Building2,
  ClipboardCheck,
  GraduationCap,
  History,
  MapPin,
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

export interface SupervisorDetailSectionProps {
  supervisor: SupervisorDetailResponse;
  offices: OfficeResponse[];
  approvedApplications: ApplicationResponse[];
  auditLogs: AuditLogResponse[];
  isAuditPending: boolean;
  isAuditError: boolean;
  auditErrorMessage?: string;
  onRetryAudit: () => void;

  assignOpen: boolean;
  internshipId: string;
  isAssigning: boolean;
  isRemoving: boolean;
  onOpenAssign: () => void;
  onCloseAssign: () => void;
  onInternshipIdChange: (value: string) => void;
  onSubmitAssign: () => void | Promise<void>;
  onRemoveAssignment: (assignmentId: string) => void | Promise<void>;

  formOpen: boolean;
  formData: SupervisorFormType;
  showPassword: boolean;
  setShowPassword: Dispatch<SetStateAction<boolean>>;
  isSavingForm: boolean;
  onOpenEdit: () => void;
  onCloseForm: () => void;
  onChangeForm: (partial: Partial<SupervisorFormType>) => void;
  onSubmitForm: () => void | Promise<void>;

  isDeleting?: boolean;
  onDelete: () => void | Promise<void>;
}

export function SupervisorDetailSection({
  supervisor,
  offices,
  approvedApplications,
  auditLogs,
  isAuditPending,
  isAuditError,
  auditErrorMessage,
  onRetryAudit,
  assignOpen,
  internshipId,
  isAssigning,
  isRemoving,
  onOpenAssign,
  onCloseAssign,
  onInternshipIdChange,
  onSubmitAssign,
  onRemoveAssignment,
  formOpen,
  formData,
  showPassword,
  setShowPassword,
  isSavingForm,
  onOpenEdit,
  onCloseForm,
  onChangeForm,
  onSubmitForm,
  isDeleting = false,
  onDelete,
}: SupervisorDetailSectionProps) {
  const activeAssignments = supervisor.assignments ?? [];
  const pastAssignments = supervisor.pastAssignments ?? [];
  const assignedInternshipIds = activeAssignments
    .map((a) => a.internshipId)
    .filter((id): id is string => Boolean(id));

  const summary = supervisor.summary ?? {
    totalAssignmentsCount: activeAssignments.length + pastAssignments.length,
    activeAssignmentsCount: supervisor.activeAssignmentsCount,
    completedInternshipsCount: [...activeAssignments, ...pastAssignments].filter((a) =>
      ['COMPLETED', 'CERTIFICATE_GENERATED', 'ARCHIVED'].includes(a.internship?.status ?? ''),
    ).length,
    evaluationsTotalCount: 0,
    evaluationsFinalCount: 0,
  };

  return (
    <section className="flex flex-col gap-5 sm:gap-6">
      <StaffDetailHeader
        backHref="/hr_admin/supervisors"
        backLabel="Kembali ke Daftar Mentor"
        roleTitle="Mentor / Pembimbing Lapangan"
        fullName={supervisor.fullName}
        email={supervisor.email}
        isActive={supervisor.isActive}
        emailVerified={supervisor.emailVerified}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenEdit}
              className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
            >
              <Pencil className="size-3.5" />
              <span>Ubah Akun</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onOpenAssign}
              className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
            >
              <UserPlus className="size-3.5" />
              <span>Tetapkan Magang</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => {
                void onDelete();
              }}
              className="min-h-9 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 pointer-coarse:min-h-11"
            >
              <Trash2 className="size-3.5" />
              <span>Hapus</span>
            </Button>
          </>
        }
      />

      {/* Ringkasan Kinerja & Penugasan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Bimbingan Aktif"
          value={summary.activeAssignmentsCount}
          description="Peserta aktif saat ini"
          icon={UserCheck}
          tone="primary"
        />
        <StatCard
          label="Total Penugasan"
          value={summary.totalAssignmentsCount}
          description="Aktif & riwayat selesai"
          icon={Users}
          tone="info"
        />
        <StatCard
          label="Magang Selesai"
          value={summary.completedInternshipsCount}
          description="Lulus / bersertifikat / arsip"
          icon={GraduationCap}
          tone="success"
        />
        <StatCard
          label="Evaluasi Final"
          value={`${summary.evaluationsFinalCount}/${summary.evaluationsTotalCount}`}
          description="Nilai telah dikunci"
          icon={ClipboardCheck}
          tone="warning"
        />
      </div>

      {/* Penempatan & Informasi Akun */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-primary shrink-0" />
              <span>Penempatan & Bidang Tugas</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
              <span className="text-xs font-medium text-muted-foreground">Unit Kantor PLN</span>
              <p className="mt-0.5 text-sm font-semibold text-foreground break-words">
                {supervisor.officeLocation?.name ?? 'Belum ditentukan'}
              </p>
              {supervisor.officeLocation?.address ? (
                <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" />
                  <span>{supervisor.officeLocation.address}</span>
                </p>
              ) : null}
            </div>

            <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
              <span className="text-xs font-medium text-muted-foreground">Bidang / Departemen</span>
              <div className="mt-1 flex items-center gap-2">
                <Briefcase className="size-4 text-primary shrink-0" />
                <span className="text-sm font-semibold text-foreground break-words">
                  {supervisor.department?.name ?? 'Belum ditentukan'}
                </span>
              </div>
              {supervisor.department?.code ? (
                <span className="mt-1 inline-block rounded bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-medium text-primary">
                  Kode: {supervisor.department.code}
                </span>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <div className="xl:col-span-2">
          <StaffAccountSecurityCard
            roleLabel="Mentor / Pembimbing Magang"
            isActive={supervisor.isActive}
            emailVerified={supervisor.emailVerified}
            emailVerifiedAt={supervisor.emailVerifiedAt}
            createdAt={supervisor.createdAt}
            lastLoginAt={supervisor.lastLoginAt}
            lastActiveAt={supervisor.lastActiveAt}
          />
        </div>
      </div>

      {/* Tab Daftar Bimbingan Aktif, Riwayat Penugasan, dan Log Aktivitas */}
      <Tabs defaultValue="active" className="w-full gap-4">
        <TabsList>
          <TabsTrigger value="active" className="gap-1.5">
            <Users className="size-3.5" />
            <span>Bimbingan Aktif ({activeAssignments.length})</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <GraduationCap className="size-3.5" />
            <span>Riwayat Bimbingan ({pastAssignments.length})</span>
          </TabsTrigger>
          <TabsTrigger value="activity" className="gap-1.5">
            <History className="size-3.5" />
            <span>Riwayat Aktivitas ({auditLogs.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-3">
          {activeAssignments.length === 0 ? (
            <Card className="flex flex-col items-center gap-3 border-dashed px-6 py-10 text-center">
              <Users className="size-7 text-muted-foreground/50" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Belum ada bimbingan aktif</p>
                <p className="text-xs text-muted-foreground">
                  Gunakan tombol &ldquo;Tetapkan Magang&rdquo; untuk menugaskan peserta yang telah
                  disetujui.
                </p>
              </div>
              <Button type="button" size="sm" onClick={onOpenAssign} className="min-h-9">
                <UserPlus className="mr-1.5 size-4" />
                Tetapkan Magang
              </Button>
            </Card>
          ) : (
            <SupervisorAssignmentsTable
              assignments={activeAssignments}
              mode="active"
              isRemoving={isRemoving}
              onRemoveAssignment={onRemoveAssignment}
            />
          )}
        </TabsContent>

        <TabsContent value="history">
          <SupervisorAssignmentsTable assignments={pastAssignments} mode="history" />
        </TabsContent>

        <TabsContent value="activity">
          <StaffActivityLogPanel
            logs={auditLogs}
            isPending={isAuditPending}
            isError={isAuditError}
            errorMessage={auditErrorMessage}
            onRetry={onRetryAudit}
          />
        </TabsContent>
      </Tabs>

      <SupervisorAssignInternDialog
        open={assignOpen}
        internshipId={internshipId}
        approvedApplications={approvedApplications}
        assignedInternshipIds={assignedInternshipIds}
        isAssigning={isAssigning}
        onInternshipIdChange={onInternshipIdChange}
        onClose={onCloseAssign}
        onSubmit={onSubmitAssign}
      />

      <SupervisorFormDialog
        open={formOpen}
        isEditing
        onClose={onCloseForm}
        offices={offices}
        formData={formData}
        onChange={onChangeForm}
        onSubmit={onSubmitForm}
        setShowPassword={setShowPassword}
        showPassword={showPassword}
        isPending={isSavingForm}
      />
    </section>
  );
}
