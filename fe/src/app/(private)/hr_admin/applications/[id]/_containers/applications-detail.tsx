'use client';

import {
  type ApproveApplicationFormField,
  type ApproveApplicationFormState,
  type ApproveQuotaStatus,
  syncApproveFormField,
  toDateInput,
} from '@/components/organisms/application/ApplicationApproveForm';
import type {
  RejectApplicationFormField,
  RejectApplicationFormState,
} from '@/components/organisms/application/ApplicationRejectForm';
import { ApplicationReviewSection } from '@/components/page/hr/ApplicationReviewSection';
import { useApi } from '@/hooks/useService/useApi';
import { calculateLockedEndDate, extractRequestedDuration } from '@/utils/date-utils';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';

const EMPTY_APPROVE_FORM: ApproveApplicationFormState = {
  departmentId: '',
  officeLocationId: '',
  supervisorId: '',
  actualStartDate: '',
  actualEndDate: '',
  notes: '',
};

const EMPTY_REJECT_FORM: RejectApplicationFormState = {
  reason: '',
};

export default function HrApplicationDetailContainer({ id }: { id: string }) {
  const api = useApi();
  const router = useRouter();

  const [mode, setMode] = useState<'view' | 'approve' | 'reject'>('view');
  const [approveForm, setApproveForm] = useState<ApproveApplicationFormState>(EMPTY_APPROVE_FORM);
  const [rejectForm, setRejectForm] = useState<RejectApplicationFormState>(EMPTY_REJECT_FORM);
  const [previewOfficeId, setPreviewOfficeId] = useState<string>('');

  const detail = api.application.query.detail({ id }, { enabled: Boolean(id) });
  const departments = api.department.query.list({ limit: 100 });
  const offices = api.office.query.list({ limit: 100 });
  const supervisors = api.supervisor.query.list({ limit: 100 });

  const approve = api.application.mutate.approve();
  const reject = api.application.mutate.reject();

  const requestedStart = toDateInput(detail.data?.requestedStartDate);
  const requestedEnd = toDateInput(detail.data?.requestedEndDate);
  const lockedDuration = useMemo(
    () => extractRequestedDuration(requestedStart, requestedEnd),
    [requestedStart, requestedEnd],
  );

  const defaultOfficeId =
    detail.data?.officeLocation?.id ??
    (detail.data as { officeLocationId?: string | null } | undefined)?.officeLocationId ??
    '';

  const activeOfficeId =
    mode === 'approve'
      ? approveForm.officeLocationId || defaultOfficeId
      : previewOfficeId || defaultOfficeId;

  const activeDepartmentId = mode === 'approve' ? approveForm.departmentId : '';

  const activeStartDate = mode === 'approve' ? approveForm.actualStartDate : requestedStart;
  const activeEndDate =
    mode === 'approve'
      ? approveForm.actualEndDate ||
        calculateLockedEndDate(approveForm.actualStartDate, requestedStart, requestedEnd)
      : requestedEnd;

  const hasValidRange = Boolean(
    activeStartDate && activeEndDate && activeStartDate < activeEndDate,
  );

  // Query real-time kuota + jadwal keluar anak magang di kantor terpilih
  const officeAvailability = api.quota.query.availability(
    {
      officeLocationId: activeOfficeId || undefined,
      departmentId: activeDepartmentId || undefined,
      startDate: hasValidRange ? activeStartDate : undefined,
      endDate: hasValidRange ? activeEndDate : undefined,
      includeOccupants: true,
    },
    { enabled: Boolean(detail.data && activeOfficeId) },
  );

  // Query ringkasan seluruh kantor agar HR bisa membandingkan kuota lintas kantor
  const allOfficesAvailability = api.quota.query.availability(
    {
      officeLocationId: 'ALL',
      startDate: hasValidRange ? activeStartDate : undefined,
      endDate: hasValidRange ? activeEndDate : undefined,
      includeOccupants: true,
    },
    { enabled: Boolean(detail.data) },
  );

  const activeOfficeName = useMemo(() => {
    const fromList = (offices.data ?? []).find((o) => o.id === activeOfficeId)?.name;
    return (
      fromList ?? officeAvailability.data?.officeName ?? detail.data?.officeLocation?.name ?? null
    );
  }, [
    offices.data,
    activeOfficeId,
    officeAvailability.data?.officeName,
    detail.data?.officeLocation?.name,
  ]);

  // Status ketersediaan untuk form approval (mencegah submit saat slot pasti penuh)
  const quotaStatus = useMemo<ApproveQuotaStatus | undefined>(() => {
    if (mode !== 'approve') return undefined;
    const avail = officeAvailability.data;
    if (!avail || !avail.quotaId || avail.totalCapacity <= 0) return undefined;

    if (avail.totalAvailable <= 0) {
      return {
        isFull: true,
        message: `Total kuota kantor penuh (${avail.totalOccupied}/${avail.totalCapacity}) pada periode ini.`,
        suggestedDate: avail.nextAvailableDate ?? null,
      };
    }

    if (
      activeDepartmentId &&
      avail.hasDepartmentAllocation &&
      (avail.departmentAvailable ?? 0) <= 0
    ) {
      const dept = avail.departments?.find((d) => d.departmentId === activeDepartmentId);
      return {
        isFull: true,
        message: `Kuota departemen ${dept?.departmentName ?? 'terpilih'} penuh (${dept?.occupied ?? avail.departmentOccupied ?? 0}/${dept?.allocatedCapacity ?? avail.departmentCapacity ?? 0}) pada periode ini.`,
        suggestedDate: dept?.nextAvailableDate ?? avail.departmentNextAvailableDate ?? null,
      };
    }

    return { isFull: false };
  }, [mode, officeAvailability.data, activeDepartmentId]);

  const handleApproveFieldChange = useCallback(
    (field: ApproveApplicationFormField, value: string) => {
      setApproveForm((prev) =>
        syncApproveFormField(prev, field, value, {
          departments: departments.data ?? [],
          offices: offices.data ?? [],
          supervisors: supervisors.data ?? [],
          requestedStartDate: requestedStart,
          requestedEndDate: requestedEnd,
        }),
      );
    },
    [departments.data, offices.data, supervisors.data, requestedStart, requestedEnd],
  );

  const handleRejectFieldChange = useCallback(
    (field: RejectApplicationFormField, value: string) => {
      setRejectForm((prev) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const handleOpenApprove = useCallback(() => {
    const startVal = toDateInput(detail.data?.requestedStartDate);
    const endVal =
      calculateLockedEndDate(
        startVal,
        detail.data?.requestedStartDate,
        detail.data?.requestedEndDate,
      ) || toDateInput(detail.data?.requestedEndDate);

    setApproveForm({
      ...EMPTY_APPROVE_FORM,
      officeLocationId: previewOfficeId || defaultOfficeId,
      actualStartDate: startVal,
      actualEndDate: endVal,
    });
    setMode('approve');
  }, [detail.data, previewOfficeId, defaultOfficeId]);

  const handleOpenReject = useCallback(() => {
    setRejectForm(EMPTY_REJECT_FORM);
    setMode('reject');
  }, []);

  const handleBackToView = useCallback(() => {
    setMode('view');
  }, []);

  const handleSelectSidebarOffice = useCallback(
    (officeId: string) => {
      if (mode === 'approve') {
        handleApproveFieldChange('officeLocationId', officeId);
      } else {
        setPreviewOfficeId(officeId);
      }
    },
    [mode, handleApproveFieldChange],
  );

  const handleSelectSidebarDepartment = useCallback(
    (departmentId: string) => {
      if (mode === 'approve') {
        handleApproveFieldChange('departmentId', departmentId);
      }
    },
    [mode, handleApproveFieldChange],
  );

  const handleApplySuggestedStartDate = useCallback(
    (isoDate: string) => {
      if (mode === 'approve' && isoDate) {
        handleApproveFieldChange('actualStartDate', isoDate);
      }
    },
    [mode, handleApproveFieldChange],
  );

  const handleSubmitApprove = useCallback(async () => {
    if (!id) return;
    if (!approveForm.actualStartDate || !approveForm.actualStartDate.trim()) return;
    const lockedEnd =
      calculateLockedEndDate(approveForm.actualStartDate, requestedStart, requestedEnd) ||
      approveForm.actualEndDate;

    await approve.mutateAsync({
      params: { id },
      body: {
        departmentId: approveForm.departmentId,
        officeLocationId: approveForm.officeLocationId || undefined,
        supervisorId: approveForm.supervisorId,
        actualStartDate: approveForm.actualStartDate,
        actualEndDate: lockedEnd || undefined,
        notes: approveForm.notes || undefined,
      },
    });
    setMode('view');
    setApproveForm(EMPTY_APPROVE_FORM);
    setRejectForm(EMPTY_REJECT_FORM);
    router.push('/hr_admin/applications');
  }, [approve, approveForm, id, requestedStart, requestedEnd, router]);

  const handleSubmitReject = useCallback(async () => {
    if (!id) return;
    await reject.mutateAsync({
      params: { id },
      body: { reason: rejectForm.reason.trim() },
    });
    setMode('view');
    setApproveForm(EMPTY_APPROVE_FORM);
    setRejectForm(EMPTY_REJECT_FORM);
    router.push('/hr_admin/applications');
  }, [reject, rejectForm, id, router]);

  return (
    <ApplicationReviewSection
      state={{
        isPending: detail.isPending,
        isError: detail.isError,
        errorMessage: detail.error?.message,
        detail: detail.data ?? null,
        mode,
        isApproving: approve.isPending,
        isRejecting: reject.isPending,
        departments: departments.data ?? [],
        offices: offices.data ?? [],
        supervisors: supervisors.data ?? [],
        approveForm,
        rejectForm,
        quotaContext: {
          officeId: activeOfficeId,
          officeName: activeOfficeName,
          departmentId: activeDepartmentId,
          startDate: activeStartDate,
          endDate: activeEndDate,
          durationLabel: lockedDuration?.label ?? null,
          officeAvailability: officeAvailability.data ?? null,
          isOfficeLoading: officeAvailability.isPending || officeAvailability.isFetching,
          allOfficesAvailability: allOfficesAvailability.data ?? null,
          isAllOfficesLoading:
            allOfficesAvailability.isPending || allOfficesAvailability.isFetching,
          quotaStatus,
        },
      }}
      actions={{
        onOpenApprove: handleOpenApprove,
        onOpenReject: handleOpenReject,
        onBackToView: handleBackToView,
        onApproveFieldChange: handleApproveFieldChange,
        onRejectFieldChange: handleRejectFieldChange,
        onSelectSidebarOffice: handleSelectSidebarOffice,
        onSelectSidebarDepartment: handleSelectSidebarDepartment,
        onApplySuggestedStartDate: handleApplySuggestedStartDate,
        onSubmitApprove: handleSubmitApprove,
        onSubmitReject: handleSubmitReject,
        onRetry: () => {
          void detail.refetch();
        },
      }}
    />
  );
}
