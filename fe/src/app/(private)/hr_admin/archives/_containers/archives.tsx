'use client';

import { ArchiveAlumniSection } from '@/components/page/hr/ArchiveAlumniSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useApi } from '@/hooks/useService/useApi';
import type { ArchiveListQuery } from '@/types/api/archive.types';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';

export default function HrArchivesContainer() {
  const api = useApi();
  const ns = useAppNameSpace();

  const [filters, setFilters] = useState<ArchiveListQuery>({
    page: 1,
    limit: 10,
    status: 'ALL_FINISHED',
  });
  const [previewRequested, setPreviewRequested] = useState(false);

  const officesQuery = api.office.query.list({ limit: 100 });
  const departmentsQuery = api.department.query.list({ limit: 100 });
  const summaryQuery = api.archive.query.summary({
    keyword: filters.keyword,
    institutionId: filters.institutionId,
    officeLocationId: filters.officeLocationId,
    departmentId: filters.departmentId,
    year: filters.year,
    status: filters.status,
  });
  const alumniQuery = api.archive.query.alumni(filters);
  const previewQuery = api.archive.query.preview({ enabled: previewRequested });

  const runBatchMutation = api.archive.mutate.runBatch();
  const exportMutation = api.archive.mutate.exportExcel();

  const selectedInstitutionName = useMemo(() => {
    if (!filters.institutionId) return null;
    const match = summaryQuery.data?.byInstitution.find(
      (i) => i.institutionId === filters.institutionId,
    );
    return match?.institutionName ?? null;
  }, [filters.institutionId, summaryQuery.data?.byInstitution]);

  const handleFilterChange = useCallback((patch: Partial<ArchiveListQuery>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters({ page: 1, limit: 10, status: 'ALL_FINISHED' });
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setFilters((prev) => ({ ...prev, page }));
  }, []);

  const handleOpenPreviewDialog = useCallback(() => {
    setPreviewRequested(true);
    void previewQuery.refetch();
  }, [previewQuery]);

  const handleRunArchiveBatch = useCallback(
    async (internshipId?: string) => {
      if (internshipId) {
        const confirmed = await ns.alert.confirm({
          title: 'Arsipkan Peserta Magang Ini?',
          deskripsi:
            'Log absensi harian dan file lampiran pendaftaran lama akan diringkas & dihapus, sementara akun alumni (mode baca-saja), kampus, periode, mentor, nilai akhir, dan QR sertifikat tetap disimpan permanen.',
          confirmButtonText: 'Ya, Arsipkan',
          icon: 'question',
        });
        if (!confirmed) return;
      }

      await runBatchMutation.mutateAsync(internshipId ? { internshipId } : undefined);
      await Promise.all([summaryQuery.refetch(), alumniQuery.refetch(), previewQuery.refetch()]);
    },
    [alumniQuery, ns.alert, previewQuery, runBatchMutation, summaryQuery],
  );

  const handleExportExcel = useCallback(async () => {
    try {
      toast.loading('Menyiapkan file Excel rekap alumni...', { id: 'archive-export' });
      const res = await exportMutation.mutateAsync({
        keyword: filters.keyword,
        institutionId: filters.institutionId,
        officeLocationId: filters.officeLocationId,
        departmentId: filters.departmentId,
        year: filters.year,
        status: filters.status,
      });

      const dateStamp = new Date().toISOString().slice(0, 10);
      let filename = `SIMAD-Arsip-Alumni-${dateStamp}.xlsx`;
      const disposition = res.headers.get('content-disposition');
      if (disposition?.includes('filename=')) {
        const match = disposition.match(/filename="?([^"]+)"?/);
        if (match?.[1]) filename = match[1];
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('File Excel rekap alumni berhasil diunduh', { id: 'archive-export' });
    } catch {
      toast.dismiss('archive-export');
    }
  }, [exportMutation, filters]);

  const handleRetry = useCallback(() => {
    void summaryQuery.refetch();
    void alumniQuery.refetch();
  }, [alumniQuery, summaryQuery]);

  return (
    <ArchiveAlumniSection
      state={{
        summary: summaryQuery.data ?? null,
        isSummaryPending: summaryQuery.isPending,
        isSummaryError: summaryQuery.isError,
        summaryErrorMessage: summaryQuery.error?.message,
        alumni: alumniQuery.data?.data ?? [],
        isAlumniPending: alumniQuery.isPending,
        isAlumniError: alumniQuery.isError,
        alumniErrorMessage: alumniQuery.error?.message,
        page:
          typeof alumniQuery.data?.meta?.page === 'number'
            ? alumniQuery.data.meta.page
            : (filters.page ?? 1),
        totalPages:
          typeof alumniQuery.data?.meta?.totalPages === 'number'
            ? alumniQuery.data.meta.totalPages
            : 1,
        totalItems:
          typeof alumniQuery.data?.meta?.total === 'number' ? alumniQuery.data.meta.total : 0,
        limit: filters.limit ?? 10,
        preview: previewQuery.data ?? null,
        isPreviewPending: previewQuery.isPending || previewQuery.isFetching,
        filters,
        selectedInstitutionName,
        offices: officesQuery.data ?? [],
        departments: departmentsQuery.data ?? [],
        isRunningArchive: runBatchMutation.isPending,
        isExporting: exportMutation.isPending,
      }}
      actions={{
        onFilterChange: handleFilterChange,
        onResetFilters: handleResetFilters,
        onPageChange: handlePageChange,
        onExportExcel: handleExportExcel,
        onOpenPreviewDialog: handleOpenPreviewDialog,
        onRunArchiveBatch: handleRunArchiveBatch,
        onRetry: handleRetry,
      }}
    />
  );
}
