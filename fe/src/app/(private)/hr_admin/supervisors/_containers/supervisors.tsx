'use client';

import { useCallback, useEffect, useState } from 'react';

import type { SupervisorFormType } from '@/components/organisms/supervisor/SupervisorFormDialog';
import { SupervisorsSection } from '@/components/page/hr/SupervisorsSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useDebounce } from '@/hooks/useDebounce';
import { useApi } from '@/hooks/useService/useApi';
import type { CreateSupervisorBody, UpdateSupervisorBody } from '@/types/api/supervisor.types';

/**
 * Container halaman Mentor (HR Admin) — orchestration layer daftar mentor.
 */
export default function HrSupervisorsContainer() {
  const api = useApi();
  const ns = useAppNameSpace();

  const [keyword, setKeyword] = useState('');
  const [selectedOfficeId, setSelectedOfficeId] = useState<string>('');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<SupervisorFormType>({
    fullName: '',
    email: '',
    officeId: '',
    departmentId: '',
    password: '',
    isActive: true,
    bypassEmailVerification: true,
    emailVerified: false,
  });

  const debouncedKeyword = useDebounce(keyword, 350);

  const list = api.supervisor.query.list({
    keyword: debouncedKeyword || undefined,
    officeId: selectedOfficeId || undefined,
    departmentId: selectedDepartmentId || undefined,
    limit: 100,
  });

  const isSearching = list.isFetching || keyword !== debouncedKeyword;

  const editingDetail = api.supervisor.query.detail(
    { supervisorId: editingId ?? '' },
    { enabled: Boolean(editingId) },
  );

  const departments = api.department.query.list({});
  const offices = api.office.query.list({ limit: 100 });

  const createSupervisor = api.supervisor.mutate.create();
  const updateSupervisor = api.supervisor.mutate.update();
  const deleteSupervisor = api.supervisor.mutate.delete();
  const sendNotification = api.notification.mutate.send();

  useEffect(() => {
    if (editingId && editingDetail.data) {
      const departmentId = editingDetail.data.departmentId ?? '';
      const officeId =
        editingDetail.data.officeId ??
        offices.data?.find((o) => o.departments.some((d) => d.id === departmentId))?.id ??
        '';
      setFormData({
        fullName: editingDetail.data.fullName,
        email: editingDetail.data.email,
        officeId,
        departmentId,
        password: '',
        isActive: editingDetail.data.isActive,
        emailVerified: editingDetail.data.emailVerified ?? false,
      });
    }
  }, [editingDetail.data, editingId, offices.data]);

  const handleOpenCreateForm = useCallback(() => {
    setEditingId(null);
    setShowPassword(false);
    setFormData({
      fullName: '',
      email: '',
      officeId: '',
      departmentId: '',
      password: '',
      isActive: true,
      bypassEmailVerification: true,
      emailVerified: false,
    });
    setFormOpen(true);
  }, []);

  const handleOpenEditForm = useCallback((id: string) => {
    setEditingId(id);
    setFormOpen(true);
  }, []);

  const handleCloseForm = useCallback(() => {
    setFormOpen(false);
    setEditingId(null);
  }, []);

  const handleChangeForm = useCallback((partial: Partial<SupervisorFormType>) => {
    setFormData((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleSubmitForm = useCallback(async () => {
    if (editingId) {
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
        params: { supervisorId: editingId },
        body: updateBody,
      });
    } else {
      const createBody: CreateSupervisorBody = {
        fullName: formData.fullName,
        email: formData.email,
        departmentId: formData.departmentId,
        officeId: formData.officeId || undefined,
        password: formData.password,
        bypassEmailVerification: Boolean(formData.bypassEmailVerification),
      };
      await createSupervisor.mutateAsync(createBody);
    }
    setFormOpen(false);
    setEditingId(null);
  }, [editingId, createSupervisor, updateSupervisor, formData]);

  const handleDeleteSupervisor = useCallback(
    async (id: string) => {
      await deleteSupervisor.mutateAsync({ supervisorId: id });
    },
    [deleteSupervisor],
  );

  const handleSendNotification = useCallback(
    async (data: {
      title: string;
      message: string;
      typeCode?: string;
      isBroadcast?: boolean;
    }) => {
      await sendNotification.mutateAsync(data);
    },
    [sendNotification],
  );

  const handleSelectOffice = useCallback((officeId: string) => {
    setSelectedOfficeId(officeId);
    setSelectedDepartmentId('');
  }, []);

  const handleResetFilter = useCallback(() => {
    setSelectedOfficeId('');
    setSelectedDepartmentId('');
    setKeyword('');
  }, []);

  return (
    <SupervisorsSection
      state={{
        isPending: list.isPending,
        isFetching: isSearching,
        isError: list.isError,
        errorMessage: list.error?.message,
        supervisors: list.data ?? [],
        keyword,
        selectedOfficeId,
        selectedDepartmentId,
        setShowPassword,
        showPassword,
        alert: ns.alert,
        departments: departments.data ?? [],
        offices: offices.data ?? [],
        formOpen,
        formIsPending:
          createSupervisor.isPending ||
          updateSupervisor.isPending ||
          (Boolean(editingId) && editingDetail.isPending),
        editingData: editingId && editingDetail.data ? editingDetail.data : null,
        formData,
        isNotificationPending: sendNotification.isPending,
      }}
      actions={{
        onKeywordChange: setKeyword,
        onSearch: () => {},
        onRetry: () => {
          void list.refetch();
        },
        onSelectOffice: handleSelectOffice,
        onSelectDepartment: setSelectedDepartmentId,
        onResetFilter: handleResetFilter,
        onOpenCreateForm: handleOpenCreateForm,
        onOpenEditForm: handleOpenEditForm,
        onCloseForm: handleCloseForm,
        onChangeForm: handleChangeForm,
        onSubmitForm: handleSubmitForm,
        onDeleteSupervisor: handleDeleteSupervisor,
        onSendNotification: handleSendNotification,
      }}
    />
  );
}
