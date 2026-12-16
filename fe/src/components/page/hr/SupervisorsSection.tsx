'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { UserAuditLogModal } from '@/components/organisms/audit-log/UserAuditLogModal';
import { SendNotificationModal } from '@/components/organisms/notification/SendNotificationModal';
import { SupervisorAssignInternDialog } from '@/components/organisms/supervisor/SupervisorAssignInternDialog';
import { SupervisorDetailDialog } from '@/components/organisms/supervisor/SupervisorDetailDialog';
import {
  SupervisorFormDialog,
  type SupervisorFormType,
} from '@/components/organisms/supervisor/SupervisorFormDialog';
import { SupervisorTable } from '@/components/organisms/supervisor/SupervisorTable';
import type { ApplicationResponse } from '@/types/api/application.types';
import type { DepartmentResponse } from '@/types/api/department.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { SupervisorDetailResponse, SupervisorResponse } from '@/types/api/supervisor.types';
import type { AlertContexType } from '@/types/ui';
import { AlertCircle, Bell, Loader2, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface SupervisorsSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  supervisors: SupervisorResponse[];
  keyword: string;
  selectedOfficeId?: string;
  selectedDepartmentId?: string;
  detail: SupervisorDetailResponse | null;
  isDetailPending: boolean;
  isAssigning: boolean;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  isRemoving: boolean;
  approvedApplications: ApplicationResponse[];
  assignOpen: boolean;
  internshipId: string;
  departments: DepartmentResponse[];
  offices: OfficeResponse[];
  formOpen: boolean;
  formIsPending: boolean;
  editingData: SupervisorDetailResponse | null;
  formData: SupervisorFormType;
  alert: AlertContexType;
  isNotificationPending?: boolean;
}

export interface SupervisorsSectionActions {
  onKeywordChange: (keyword: string) => void;
  onSearch: () => void;
  onRetry?: () => void;
  onSelectOffice?: (id: string) => void;
  onSelectDepartment?: (id: string) => void;
  onResetFilter?: () => void;
  onSelectSupervisor: (id: string) => void;
  onCloseDetail: () => void;
  onOpenAssign: () => void;
  onCloseAssign: () => void;
  onInternshipIdChange: (internshipId: string) => void;
  onSubmitAssign: () => void | Promise<void>;
  onRemoveAssignment: (assignmentId: string) => void | Promise<void>;
  onOpenCreateForm: () => void;
  onOpenEditForm: (id: string) => void;
  onCloseForm: () => void;
  onChangeForm: (data: Partial<SupervisorFormType>) => void;
  onSubmitForm: () => void | Promise<void>;
  onDeleteSupervisor: (id: string) => void | Promise<void>;
  onSendNotification?: (data: {
    title: string;
    message: string;
    typeCode?: string;
    isBroadcast?: boolean;
  }) => Promise<void>;
}

export interface SupervisorsSectionProps {
  state: SupervisorsSectionState;
  actions: SupervisorsSectionActions;
}

export function SupervisorsSection({ state, actions }: SupervisorsSectionProps) {
  const [query, setQuery] = useState(state.keyword);
  const [auditUserId, setAuditUserId] = useState<string | null>(null);
  const [auditUserName, setAuditUserName] = useState<string | undefined>();
  const [sendNotifOpen, setSendNotifOpen] = useState(false);

  const assignedInternshipIds = (state.detail?.assignments ?? [])
    .map((a) => a.internshipId)
    .filter((id): id is string => Boolean(id));

  const isInitialLoading = state.isPending && state.supervisors.length === 0;

  const availableDepartments = useMemo(() => {
    if (!state.selectedOfficeId) return state.departments;
    const office = state.offices.find((o) => o.id === state.selectedOfficeId);
    if (!office) return state.departments;
    return state.departments.filter((d) => office.departments?.some((od) => od.id === d.id));
  }, [state.selectedOfficeId, state.offices, state.departments]);

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Mentor</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola mentor pembimbing dan penugasan peserta magang.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3 w-full sm:w-auto sm:justify-end">
          {actions.onSendNotification && (
            <Button
              variant="outline"
              onClick={() => setSendNotifOpen(true)}
              className="min-h-9 pointer-coarse:min-h-11 text-xs sm:text-sm"
            >
              <Bell className="mr-1.5 size-4 text-primary shrink-0" />
              <span className="truncate sm:hidden">Pengumuman</span>
              <span className="hidden sm:inline">Kirim Pengumuman</span>
            </Button>
          )}

          <Button
            onClick={() => actions.onOpenCreateForm()}
            className={`min-h-9 pointer-coarse:min-h-11 text-xs sm:text-sm ${actions.onSendNotification ? '' : 'col-span-2 sm:col-span-1'}`}
          >
            Buat Mentor
          </Button>
        </div>
      </header>

      {/* Bar Pencarian dan Filter Kantor & Departemen */}
      <div className="flex flex-col gap-2.5 @3xl/main:flex-row @3xl/main:items-center">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              actions.onKeywordChange(e.target.value);
            }}
            placeholder="Cari nama / email mentor..."
            className="pl-9 pr-9 h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
          {state.isFetching && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 @3xl/main:flex @3xl/main:items-center">
          {/* Filter Kantor */}
          <div className="w-full @3xl/main:w-[200px]">
            <Select
              value={state.selectedOfficeId || '__all__'}
              onValueChange={(val) => actions.onSelectOffice?.(val === '__all__' ? '' : val)}
            >
              <SelectTrigger className="w-full h-9 pointer-coarse:h-11">
                <SelectValue placeholder="Semua Kantor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Semua Kantor</SelectItem>
                {state.offices.map((office) => (
                  <SelectItem key={office.id} value={office.id}>
                    {office.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Filter Departemen */}
          <div className="w-full @3xl/main:w-[200px]">
            <Select
              value={state.selectedDepartmentId || '__all__'}
              onValueChange={(val) => actions.onSelectDepartment?.(val === '__all__' ? '' : val)}
            >
              <SelectTrigger className="w-full h-9 pointer-coarse:h-11">
                <SelectValue placeholder="Semua Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Semua Departemen</SelectItem>
                {availableDepartments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {(state.selectedOfficeId || state.selectedDepartmentId || query) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery('');
                actions.onKeywordChange('');
                actions.onResetFilter?.();
              }}
              className="col-span-2 h-9 pointer-coarse:h-11 px-2.5 text-xs text-muted-foreground hover:text-foreground justify-start @3xl/main:col-span-1 @3xl/main:justify-center"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {isInitialLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data mentor..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data mentor</p>
              <p className="break-words opacity-90">{state.errorMessage}</p>
            </div>
          </div>
          {actions.onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={actions.onRetry}
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      ) : (
        <SupervisorTable
          supervisors={state.supervisors}
          offices={state.offices}
          departments={state.departments}
          onSelectSupervisor={actions.onSelectSupervisor}
          onEditSupervisor={actions.onOpenEditForm}
          onDeleteSupervisor={actions.onDeleteSupervisor}
          onViewAuditLog={(userId, userName) => {
            setAuditUserId(userId);
            setAuditUserName(userName);
          }}
          alert={state.alert}
        />
      )}

      <SupervisorDetailDialog
        open={Boolean(state.detail)}
        supervisor={state.detail}
        isDetailPending={state.isDetailPending}
        isRemoving={state.isRemoving}
        onOpenAssign={actions.onOpenAssign}
        onClose={actions.onCloseDetail}
        onRemoveAssignment={actions.onRemoveAssignment}
      />

      <SupervisorAssignInternDialog
        open={state.assignOpen}
        internshipId={state.internshipId}
        approvedApplications={state.approvedApplications}
        assignedInternshipIds={assignedInternshipIds}
        isAssigning={state.isAssigning}
        onInternshipIdChange={actions.onInternshipIdChange}
        onClose={actions.onCloseAssign}
        onSubmit={actions.onSubmitAssign}
      />

      <SupervisorFormDialog
        open={state.formOpen}
        isEditing={Boolean(state.editingData)}
        onClose={actions.onCloseForm}
        offices={state.offices}
        formData={state.formData}
        onChange={actions.onChangeForm}
        onSubmit={actions.onSubmitForm}
        setShowPassword={state.setShowPassword}
        showPassword={state.showPassword}
        isPending={state.formIsPending}
      />

      {/* User Audit Log Modal */}
      <UserAuditLogModal
        open={Boolean(auditUserId)}
        userId={auditUserId}
        userName={auditUserName}
        onClose={() => setAuditUserId(null)}
      />

      {/* Broadcast Notification Modal */}
      {actions.onSendNotification && (
        <SendNotificationModal
          open={sendNotifOpen}
          isPending={Boolean(state.isNotificationPending)}
          onClose={() => setSendNotifOpen(false)}
          onSubmit={actions.onSendNotification}
        />
      )}
    </section>
  );
}
