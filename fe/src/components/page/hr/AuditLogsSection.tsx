'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { AuditLogDetailDialog } from '@/components/organisms/audit-log/AuditLogDetailDialog';
import { AuditLogTable } from '@/components/organisms/audit-log/AuditLogTable';
import type { AuditLogResponse } from '@/types/api/auditLog.types';
import { AlertCircle, RotateCcw } from 'lucide-react';

export interface AuditLogsSectionState {
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  logs: AuditLogResponse[];
  moduleOptions?: string[];
  actionOptions?: string[];
  moduleFilter: string;
  actionFilter: string;
  page?: number;
  totalPages?: number;
  total?: number;
  detail: AuditLogResponse | null;
  detailOpen?: boolean;
  detailPending?: boolean;
  detailError?: boolean;
  detailErrorMessage?: string;
}

export interface AuditLogsSectionActions {
  onModuleChange: (module: string) => void;
  onActionChange: (action: string) => void;
  onPageChange?: (page: number) => void;
  onSelectLog: (id: string) => void;
  onCloseDetail: () => void;
  onRetry: () => void;
  onResetFilter?: () => void;
}

export interface AuditLogsSectionProps {
  state: AuditLogsSectionState;
  actions: AuditLogsSectionActions;
}

export function AuditLogsSection({ state, actions }: AuditLogsSectionProps) {
  const moduleOptions =
    state.moduleOptions ??
    [...new Set(state.logs.map((log) => log.module))].sort((a, b) => a.localeCompare(b));
  const actionOptions =
    state.actionOptions ??
    [...new Set(state.logs.map((log) => log.action))].sort((a, b) => a.localeCompare(b));
  const hasFilter = Boolean(state.moduleFilter || state.actionFilter);

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">Audit Log</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Jejak aktivitas pengguna di seluruh modul sistem.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 @2xl/main:flex @2xl/main:items-center">
        <Select
          value={state.moduleFilter || 'all'}
          onValueChange={(value) => actions.onModuleChange(value === 'all' ? '' : value)}
        >
          <SelectTrigger className="h-9 w-full pointer-coarse:h-11 @2xl/main:w-52">
            <SelectValue placeholder="Semua Modul" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Modul</SelectItem>
            {moduleOptions.map((module) => (
              <SelectItem key={module} value={module}>
                {module}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={state.actionFilter || 'all'}
          onValueChange={(value) => actions.onActionChange(value === 'all' ? '' : value)}
        >
          <SelectTrigger className="h-9 w-full pointer-coarse:h-11 @2xl/main:w-52">
            <SelectValue placeholder="Semua Aksi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Aksi</SelectItem>
            {actionOptions.map((action) => (
              <SelectItem key={action} value={action}>
                {action}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilter && actions.onResetFilter && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={actions.onResetFilter}
            className="col-span-2 min-h-9 w-full @2xl/main:col-span-1 @2xl/main:w-auto pointer-coarse:min-h-11"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset Filter
          </Button>
        )}
      </div>

      {state.isPending ? (
        <Card className="p-0">
          <TableLoader label="Memuat data audit log..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="flex min-w-0 flex-col gap-1 text-destructive">
              <p className="font-semibold">Gagal memuat audit log</p>
              <p className="break-words opacity-90">{state.errorMessage}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
            onClick={actions.onRetry}
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        </div>
      ) : (
        <AuditLogTable
          logs={state.logs}
          page={state.page}
          totalPages={state.totalPages}
          total={state.total}
          onPageChange={actions.onPageChange}
          onSelectLog={actions.onSelectLog}
          onResetFilter={hasFilter ? actions.onResetFilter : undefined}
        />
      )}

      <AuditLogDetailDialog
        open={state.detailOpen}
        log={state.detail}
        isPending={state.detailPending}
        isError={state.detailError}
        errorMessage={state.detailErrorMessage}
        onClose={actions.onCloseDetail}
      />
    </section>
  );
}
