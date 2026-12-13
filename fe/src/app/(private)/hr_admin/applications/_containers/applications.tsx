'use client';

import { ApplicationsSection } from '@/components/page/hr/ApplicationsSection';
import { useDebounce } from '@/hooks/useDebounce';
import { useApi } from '@/hooks/useService/useApi';
import type { ApplicationResponse, ApplicationStatusValue } from '@/types/api/application.types';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

/**
 * Container halaman Pengajuan Magang (HR Admin) — daftar + filter.
 * Review/approve/reject ditangani di halaman detail (/hr_admin/applications/[id]).
 */
export default function HrApplicationsContainer() {
  const api = useApi();
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<string>('');
  const [keyword, setKeyword] = useState<string>('');
  const [page, setPage] = useState(1);

  const debouncedKeyword = useDebounce(keyword, 350);

  const list = api.application.query.list({
    status: (statusFilter || undefined) as ApplicationStatusValue | undefined,
    keyword: debouncedKeyword || undefined,
    page,
    limit: 10,
  });

  const isSearching = list.isFetching || keyword !== debouncedKeyword;

  const handleSelectApplication = useCallback(
    (id: string) => {
      router.push(`/hr_admin/applications/${id}`);
    },
    [router],
  );

  const handleReviewApplication = useCallback(
    (app: ApplicationResponse) => {
      router.push(`/hr_admin/applications/${app.id}`);
    },
    [router],
  );

  const handleKeywordChange = useCallback((value: string) => {
    setKeyword(value);
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handleResetFilter = useCallback(() => {
    setKeyword('');
    setStatusFilter('');
    setPage(1);
  }, []);

  const handleRetry = useCallback(() => {
    void list.refetch();
  }, [list]);

  const applications = (list.data?.data ??
    (Array.isArray(list.data) ? list.data : [])) as ApplicationResponse[];
  const meta = list.data?.meta as
    | { page?: number; totalPages?: number; total?: number }
    | undefined;

  return (
    <ApplicationsSection
      state={{
        isPending: list.isPending,
        isFetching: isSearching,
        isError: list.isError,
        errorMessage: list.error?.message,
        applications,
        statusFilter,
        keyword,
        page: meta?.page ?? page,
        totalPages: meta?.totalPages ?? 1,
        total: meta?.total ?? applications.length,
      }}
      actions={{
        onStatusChange: handleStatusChange,
        onKeywordChange: handleKeywordChange,
        onPageChange: setPage,
        onSearch: () => {},
        onSelectApplication: handleSelectApplication,
        onReviewApplication: handleReviewApplication,
        onResetFilter: handleResetFilter,
        onRetry: handleRetry,
      }}
    />
  );
}
