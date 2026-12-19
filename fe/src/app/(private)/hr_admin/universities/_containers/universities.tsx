'use client';

import type {
  UniversityFormField,
  UniversityFormMode,
  UniversityFormState,
} from '@/components/organisms/institution/UniversityFormDialog';
import {
  type MasterDataStatusFilter,
  UniversitiesSection,
} from '@/components/page/hr/UniversitiesSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useDebounce } from '@/hooks/useDebounce';
import { useApi } from '@/hooks/useService/useApi';
import type { InstitutionResponse } from '@/types/api/institution.types';
import { useCallback, useState } from 'react';

const EMPTY_FORM: UniversityFormState = {
  name: '',
  shortName: '',
  educationLevelId: '',
  province: '',
  city: '',
  logo: '',
};

function prefillInstitutionForm(institution: InstitutionResponse): UniversityFormState {
  return {
    name: institution.name ?? '',
    shortName: institution.shortName ?? '',
    educationLevelId: institution.educationLevelId ?? '',
    province: institution.province ?? '',
    city: institution.city ?? '',
    logo: (institution.logo as string | null | undefined) ?? '',
  };
}

/**
 * Container halaman Universitas / Perguruan Tinggi (HR Admin) — orchestration layer.
 */
export default function HrUniversitiesContainer() {
  const api = useApi();
  const ns = useAppNameSpace();

  const [keyword, setKeyword] = useState('');
  const [selectedEducationLevelId, setSelectedEducationLevelId] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<MasterDataStatusFilter>('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<UniversityFormMode>('admin');
  const [editing, setEditing] = useState<InstitutionResponse | null>(null);
  const [form, setForm] = useState<UniversityFormState>(EMPTY_FORM);

  const [mergeSource, setMergeSource] = useState<InstitutionResponse | null>(null);
  const [mergeSearch, setMergeSearch] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');

  const debouncedKeyword = useDebounce(keyword, 350);
  const debouncedMergeSearch = useDebounce(mergeSearch, 300);

  const list = api.institution.query.list({
    keyword: debouncedKeyword || undefined,
    educationLevelId: selectedEducationLevelId || undefined,
    verificationStatus: verificationFilter || undefined,
    page,
    limit: 10,
  });

  const pendingSummary = api.institution.query.list({
    verificationStatus: 'PENDING',
    page: 1,
    limit: 1,
  });

  const mergeCandidatesQuery = api.institution.query.list(
    {
      verificationStatus: 'VERIFIED',
      keyword: debouncedMergeSearch.trim() || undefined,
      page: 1,
      limit: 30,
    },
    { enabled: Boolean(mergeSource) },
  );

  const isSearching = list.isFetching || keyword !== debouncedKeyword;
  const educationLevelsQuery = api.institution.query.educationLevels();

  const create = api.institution.mutate.create();
  const update = api.institution.mutate.update();
  const verify = api.institution.mutate.verify();
  const merge = api.institution.mutate.merge();
  const remove = api.institution.mutate.delete();

  const meta = list.data?.meta as
    | { page?: number; limit?: number; total?: number; totalPages?: number }
    | undefined;
  const pendingMeta = pendingSummary.data?.meta as { total?: number } | undefined;

  const handleKeywordChange = useCallback((value: string) => {
    setKeyword(value);
    setPage(1);
  }, []);

  const handleEducationLevelChange = useCallback((id: string) => {
    setSelectedEducationLevelId(id);
    setPage(1);
  }, []);

  const handleVerificationFilterChange = useCallback((status: MasterDataStatusFilter) => {
    setVerificationFilter(status);
    setPage(1);
  }, []);

  const handleFieldChange = useCallback((field: UniversityFormField, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleOpenCreate = useCallback(() => {
    setEditing(null);
    setFormMode('admin');
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }, []);

  const handleOpenEdit = useCallback((institution: InstitutionResponse) => {
    setEditing(institution);
    setFormMode('admin');
    setForm(prefillInstitutionForm(institution));
    setFormOpen(true);
  }, []);

  const handleOpenVerify = useCallback((institution: InstitutionResponse) => {
    setEditing(institution);
    setFormMode('verify');
    setForm(prefillInstitutionForm(institution));
    setFormOpen(true);
  }, []);

  const handleOpenMerge = useCallback((institution: InstitutionResponse) => {
    setMergeSource(institution);
    setMergeSearch(institution.name ?? '');
    setMergeTargetId('');
  }, []);

  const handleCloseMerge = useCallback(() => {
    if (merge.isPending) return;
    setMergeSource(null);
    setMergeSearch('');
    setMergeTargetId('');
  }, [merge.isPending]);

  const handleConfirmMerge = useCallback(async () => {
    if (!mergeSource || !mergeTargetId) return;
    try {
      await merge.mutateAsync({
        params: { institutionId: mergeSource.id },
        body: { targetInstitutionId: mergeTargetId },
      });
      setMergeSource(null);
      setMergeSearch('');
      setMergeTargetId('');
    } catch {
      // Toast error otomatis ditangani oleh useAppMutation
    }
  }, [merge, mergeSource, mergeTargetId]);

  const handleCloseForm = useCallback(() => {
    if (create.isPending || update.isPending || verify.isPending) return;
    setFormOpen(false);
    setEditing(null);
  }, [create.isPending, update.isPending, verify.isPending]);

  const handleSubmit = useCallback(async () => {
    try {
      if (editing && formMode === 'verify') {
        await verify.mutateAsync({
          params: { institutionId: editing.id },
          body: {
            name: form.name.trim(),
            shortName: form.shortName.trim(),
            educationLevelId: form.educationLevelId,
            province: form.province.trim(),
            city: form.city.trim(),
            logo: form.logo.trim(),
          },
        });
      } else if (editing) {
        await update.mutateAsync({
          params: { institutionId: editing.id },
          body: {
            name: form.name.trim(),
            shortName: form.shortName.trim(),
            educationLevelId: form.educationLevelId,
            province: form.province.trim(),
            city: form.city.trim(),
            logo: form.logo.trim(),
          },
        });
      } else {
        await create.mutateAsync({
          name: form.name.trim(),
          shortName: form.shortName.trim() || undefined,
          educationLevelId: form.educationLevelId || undefined,
          province: form.province.trim() || undefined,
          city: form.city.trim() || undefined,
          logo: form.logo.trim() || undefined,
        });
      }
      setFormOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    } catch {
      // Toast error otomatis ditangani oleh useAppMutation
    }
  }, [create, editing, form, formMode, update, verify]);

  const handleDelete = useCallback(
    async (institution: InstitutionResponse) => {
      const linkedCount = institution._count?.internProfiles ?? 0;
      const confirmed = await ns.alert.confirm({
        title: 'Hapus Institusi Pendidikan?',
        deskripsi:
          linkedCount > 0
            ? `${institution.name} saat ini terhubung ke ${linkedCount} profil peserta magang. Peserta yang belum selesai magang akan diminta memilih ulang institusinya, sedangkan institusi dengan riwayat selesai/arsip hanya dapat dipindahkan lewat fitur Gabungkan. Lanjutkan?`
            : `Apakah Anda yakin ingin menghapus institusi ${institution.name}? Tindakan ini tidak dapat dibatalkan.`,
        confirmButtonText: 'Ya, Hapus',
        icon: 'warning',
      });
      if (!confirmed) return;

      try {
        await remove.mutateAsync({ institutionId: institution.id });
      } catch {
        // Toast error otomatis ditangani oleh useAppMutation
      }
    },
    [ns.alert, remove],
  );

  return (
    <UniversitiesSection
      state={{
        isPending: list.isPending,
        isFetching: isSearching,
        isError: list.isError,
        errorMessage: list.error?.message,
        universities: list.data?.data ?? [],
        educationLevels: educationLevelsQuery.data ?? [],
        selectedEducationLevelId,
        verificationFilter,
        pendingCount: pendingMeta?.total ?? 0,
        page: meta?.page ?? page,
        totalPages: meta?.totalPages ?? 1,
        total: meta?.total ?? 0,
        alert: ns.alert,
        keyword,
        formOpen,
        formMode,
        editing,
        form,
        isSaving: create.isPending || update.isPending || verify.isPending,
        mergeSource,
        mergeSearch,
        mergeIsSearching: mergeCandidatesQuery.isFetching || mergeSearch !== debouncedMergeSearch,
        mergeCandidates: mergeCandidatesQuery.data?.data ?? [],
        mergeTargetId,
        isMerging: merge.isPending,
      }}
      actions={{
        onKeywordChange: handleKeywordChange,
        onEducationLevelChange: handleEducationLevelChange,
        onVerificationFilterChange: handleVerificationFilterChange,
        onSearch: () => setPage(1),
        onPageChange: setPage,
        onOpenCreate: handleOpenCreate,
        onOpenVerify: handleOpenVerify,
        onOpenMerge: handleOpenMerge,
        onCloseMerge: handleCloseMerge,
        onMergeSearchChange: setMergeSearch,
        onMergeTargetChange: setMergeTargetId,
        onConfirmMerge: handleConfirmMerge,
        onCloseForm: handleCloseForm,
        onFieldChange: handleFieldChange,
        onSubmit: handleSubmit,
        onEdit: handleOpenEdit,
        onDelete: handleDelete,
        onRetry: () => {
          void list.refetch();
        },
      }}
    />
  );
}
