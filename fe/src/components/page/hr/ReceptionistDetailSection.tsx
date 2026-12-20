'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { StatCard } from '@/components/organisms/dashboard/StatCard';
import {
  ReceptionistFormDialog,
  type ReceptionistFormType,
} from '@/components/organisms/receptionist/ReceptionistFormDialog';
import {
  StaffAccountSecurityCard,
  StaffActivityLogPanel,
  StaffDetailHeader,
} from '@/components/organisms/staff/StaffAccountDetailPrimitives';
import type { AuditLogResponse } from '@/types/api/auditLog.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { ReceptionistDetailResponse } from '@/types/api/receptionist.types';
import {
  Activity,
  Briefcase,
  Building2,
  Clock,
  FileCheck2,
  MapPin,
  Pencil,
  Radar,
  Trash2,
  Users,
} from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

export interface ReceptionistDetailSectionProps {
  receptionist: ReceptionistDetailResponse;
  offices: OfficeResponse[];
  auditLogs: AuditLogResponse[];
  isAuditPending: boolean;
  isAuditError: boolean;
  auditErrorMessage?: string;
  onRetryAudit: () => void;

  formOpen: boolean;
  formData: ReceptionistFormType;
  showPassword: boolean;
  setShowPassword: Dispatch<SetStateAction<boolean>>;
  isSavingForm: boolean;
  onOpenEdit: () => void;
  onCloseForm: () => void;
  onChangeForm: (partial: Partial<ReceptionistFormType>) => void;
  onSubmitForm: () => void | Promise<void>;

  isDeleting?: boolean;
  onDelete: () => void | Promise<void>;
}

export function ReceptionistDetailSection({
  receptionist,
  offices,
  auditLogs,
  isAuditPending,
  isAuditError,
  auditErrorMessage,
  onRetryAudit,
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
}: ReceptionistDetailSectionProps) {
  const overview = receptionist.officeOverview ?? {
    activeInternsCount: 0,
    pendingApplicationsCount: 0,
    approvedApplicationsCount: 0,
    totalInternsCount: 0,
    departmentsCount: receptionist.officeDepartments?.length ?? 0,
    recordedActionsCount: auditLogs.length,
  };
  const schedule = receptionist.officeAttendanceSetting;
  const departments = receptionist.officeDepartments ?? [];

  return (
    <section className="flex flex-col gap-5 sm:gap-6">
      <StaffDetailHeader
        backHref="/hr_admin/receptionists"
        backLabel="Kembali ke Daftar Resepsionis"
        roleTitle="Petugas Resepsionis Kantor"
        fullName={receptionist.fullName}
        email={receptionist.email}
        isActive={receptionist.isActive}
        emailVerified={receptionist.emailVerified}
        subtitleBadges={
          <Badge variant="outline" className="border-primary/25 bg-primary/10 text-xs text-primary">
            Semua Departemen Unit
          </Badge>
        }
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
              <span>Ubah Akun & Kantor</span>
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

      {/* Ringkasan Cakupan Unit Penugasan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Peserta Aktif Kantor"
          value={overview.activeInternsCount}
          description={`Dari total ${overview.totalInternsCount} peserta magang unit`}
          icon={Users}
          tone="primary"
        />
        <StatCard
          label="Pengajuan Menunggu"
          value={overview.pendingApplicationsCount}
          description={`${overview.approvedApplicationsCount} pengajuan telah disetujui`}
          icon={FileCheck2}
          tone="warning"
        />
        <StatCard
          label="Bidang di Unit"
          value={overview.departmentsCount}
          description="Departemen dalam pantauan resepsionis"
          icon={Briefcase}
          tone="info"
        />
        <StatCard
          label="Aktivitas Tercatat"
          value={overview.recordedActionsCount}
          description="Total entri log audit akun"
          icon={Activity}
          tone="success"
        />
      </div>

      {/* Kantor Penempatan, Jadwal & Informasi Akun */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-primary shrink-0" />
              <span>Kantor Penugasan & Operasional</span>
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Unit kerja yang menjadi wilayah pantauan (read-only) resepsionis ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
              <span className="text-xs font-medium text-muted-foreground">Nama Unit Kantor</span>
              <p className="mt-0.5 text-sm font-semibold text-foreground break-words">
                {receptionist.officeLocation?.name ?? 'Belum ditugaskan ke kantor'}
              </p>
              {receptionist.officeLocation?.address ? (
                <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" />
                  <span>{receptionist.officeLocation.address}</span>
                </p>
              ) : null}
              {receptionist.officeLocation?.radiusMeter != null ? (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Radar className="size-3.5 text-primary shrink-0" />
                  <span>Radius absensi unit: {receptionist.officeLocation.radiusMeter} meter</span>
                </p>
              ) : null}
            </div>

            {schedule ? (
              <div className="rounded-lg border border-border/70 bg-muted/25 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Clock className="size-3.5 text-primary" />
                    Jam Kehadiran Kantor (WIB)
                  </span>
                  {schedule.usingDefaultSchedule ? (
                    <Badge variant="secondary" className="text-[11px]">
                      Jadwal Default
                    </Badge>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Jendela Masuk:</span>
                    <p className="font-mono font-semibold text-foreground">
                      {schedule.checkInStart ?? '-'} – {schedule.checkInEnd ?? '-'}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Batas Terlambat:</span>
                    <p className="font-mono font-semibold text-foreground">
                      {schedule.lateAfter ?? '-'}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Jendela Pulang:</span>
                    <p className="font-mono font-semibold text-foreground">
                      {schedule.checkOutStart ?? '-'} – {schedule.checkOutEnd ?? '-'}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Akhir Pekan:</span>
                    <p className="font-medium text-foreground">
                      {schedule.allowWeekend ? 'Diizinkan' : 'Hari kerja saja'}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="rounded-lg border border-border/70 bg-muted/25 p-3 space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Bidang di Kantor Ini ({departments.length})
              </span>
              {departments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada bidang aktif terhubung ke kantor ini.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {departments.map((dept) => (
                    <Badge key={dept.id} variant="secondary" className="text-xs font-normal">
                      {dept.name ?? dept.code}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="xl:col-span-3">
          <StaffAccountSecurityCard
            roleLabel="Resepsionis Unit Kantor (Akses Baca Unit)"
            isActive={receptionist.isActive}
            emailVerified={receptionist.emailVerified}
            emailVerifiedAt={receptionist.emailVerifiedAt}
            createdAt={receptionist.createdAt}
            lastLoginAt={receptionist.lastLoginAt}
            lastActiveAt={receptionist.lastActiveAt}
            extraItems={[
              {
                label: 'Cakupan Akses',
                value: 'Kuota, pengajuan masuk & peserta aktif pada kantor penugasan',
              },
              {
                label: 'Pengajuan Disetujui Unit',
                value: `${overview.approvedApplicationsCount} pengajuan`,
              },
            ]}
          />
        </div>
      </div>

      {/* Riwayat Aktivitas Akun */}
      <StaffActivityLogPanel
        logs={auditLogs}
        isPending={isAuditPending}
        isError={isAuditError}
        errorMessage={auditErrorMessage}
        onRetry={onRetryAudit}
      />

      <ReceptionistFormDialog
        open={formOpen}
        setShowPassword={setShowPassword}
        showPassword={showPassword}
        isEditing
        onClose={onCloseForm}
        offices={offices}
        formData={formData}
        onChange={onChangeForm}
        onSubmit={onSubmitForm}
        isPending={isSavingForm}
      />
    </section>
  );
}
