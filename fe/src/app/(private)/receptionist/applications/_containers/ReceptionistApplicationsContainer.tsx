'use client';

import { ReceptionistApplicationsSection } from '@/components/page/receptionist/ReceptionistApplicationsSection';
import { useDebounce } from '@/hooks/useDebounce';
import { useApi } from '@/hooks/useService/useApi';
import type { ApplicationStatusValue } from '@/types/api/application.types';
import { useState } from 'react';

export function ReceptionistApplicationsContainer() {
  const api = useApi();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ApplicationStatusValue | undefined>(undefined);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 350);

  const { data, isPending, isFetching, isError, error, refetch } = api.application.query.list({
    page,
    limit: 10,
    keyword: debouncedSearch || undefined,
    status,
  });

  const isSearching = isFetching || search !== debouncedSearch;

  const handleSearch = (query: string) => {
    setSearch(query);
    setPage(1);
  };

  const handleStatusFilter = (newStatus: ApplicationStatusValue | undefined) => {
    setStatus(newStatus);
    setPage(1);
  };

  const handleResetFilter = () => {
    setSearch('');
    setStatus(undefined);
    setPage(1);
  };

  const applications = data?.data ?? (Array.isArray(data) ? data : []);
  const meta = data?.meta as { page?: number; totalPages?: number; total?: number } | undefined;

  return (
    <ReceptionistApplicationsSection
      applications={applications}
      isPending={isPending}
      isFetching={isSearching}
      isError={isError}
      errorMessage={error?.message}
      searchQuery={search}
      statusFilter={status}
      page={meta?.page ?? page}
      totalPages={meta?.totalPages ?? 1}
      total={meta?.total ?? applications.length}
      onPageChange={setPage}
      onSearch={handleSearch}
      onStatusFilter={handleStatusFilter}
      onRefresh={refetch}
      onResetFilter={handleResetFilter}
    />
  );
}
