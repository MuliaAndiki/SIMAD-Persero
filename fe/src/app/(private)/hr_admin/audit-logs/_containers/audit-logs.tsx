'use client';

import { AuditLogsSection } from '@/components/page/hr/AuditLogsSection';
import { useApi } from '@/hooks/useService/useApi';
import { useCallback, useMemo, useState } from 'react';

/**
 * Container halaman Audit Log (HR Admin) — orchestration layer.
 *
 * Menarik daftar audit log (GET /audit-logs) dengan filter modul & aksi,
 * serta detail log (GET /audit-logs/:auditId) saat dipilih.
 * Section hanya presentasi — menerima `state` + `actions`.
 */
export default function HrAuditLogsContainer() {
  const api = useApi();

  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Kueri dasar tanpa filter untuk mempertahankan katalog opsi modul & aksi di dropdown
  const catalogQuery = api.auditLog.query.list({ limit: 100 });
  const listQueryParams = useMemo(
    () => ({
      ...(moduleFilter ? { module: moduleFilter } : {}),
      ...(actionFilter ? { action: actionFilter } : {}),
      page,
      limit: 15,
    }),
    [actionFilter, moduleFilter, page],
  );
  const list = api.auditLog.query.list(listQueryParams);
  const detail = api.auditLog.query.detail(
    { auditId: selectedId ?? '' },
    { enabled: Boolean(selectedId) },
  );

  const logs = list.data?.data ?? (Array.isArray(list.data) ? list.data : []);
  const meta = list.data?.meta as
    | { page?: number; totalPages?: number; total?: number }
    | undefined;
  const catalogLogs =
    catalogQuery.data?.data ?? (Array.isArray(catalogQuery.data) ? catalogQuery.data : []);

  const moduleOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of catalogLogs) set.add(item.module);
    for (const item of logs) set.add(item.module);
    if (moduleFilter) set.add(moduleFilter);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [catalogLogs, logs, moduleFilter]);

  const actionOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of catalogLogs) set.add(item.action);
    for (const item of logs) set.add(item.action);
    if (actionFilter) set.add(actionFilter);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [actionFilter, catalogLogs, logs]);

  const handleModuleChange = useCallback((value: string) => {
    setModuleFilter(value);
    setPage(1);
  }, []);

  const handleActionChange = useCallback((value: string) => {
    setActionFilter(value);
    setPage(1);
  }, []);

  const handleRetry = useCallback(() => {
    void list.refetch();
  }, [list]);

  const handleResetFilter = useCallback(() => {
    setModuleFilter('');
    setActionFilter('');
    setPage(1);
  }, []);

  return (
    <AuditLogsSection
      state={{
        isPending: list.isPending,
        isError: list.isError,
        errorMessage: list.error?.message,
        logs,
        moduleOptions,
        actionOptions,
        moduleFilter,
        actionFilter,
        page: meta?.page ?? page,
        totalPages: meta?.totalPages ?? 1,
        total: meta?.total ?? logs.length,
        detail: detail.data ?? null,
        detailOpen: Boolean(selectedId),
        detailPending: Boolean(selectedId) && detail.isPending,
        detailError: Boolean(selectedId) && detail.isError,
        detailErrorMessage: detail.error?.message,
      }}
      actions={{
        onModuleChange: handleModuleChange,
        onActionChange: handleActionChange,
        onPageChange: setPage,
        onSelectLog: setSelectedId,
        onCloseDetail: () => setSelectedId(null),
        onRetry: handleRetry,
        onResetFilter: handleResetFilter,
      }}
    />
  );
}
