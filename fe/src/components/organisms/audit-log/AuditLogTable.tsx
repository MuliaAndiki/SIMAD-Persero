'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { AuditLogResponse } from '@/types/api/auditLog.types';
import { formatDate } from '@/utils/string.format';
import { Eye, ScrollText } from 'lucide-react';
import { useState } from 'react';

export interface AuditLogTableProps {
  logs: AuditLogResponse[];
  onSelectLog: (id: string) => void;
  onResetFilter?: () => void;
}

const PAGE_SIZE = 15;

/**
 * AuditLogTable — organism riwayat aktivitas audit log (HR Admin).
 */
export function AuditLogTable({ logs, onSelectLog, onResetFilter }: AuditLogTableProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedLogs = logs.slice(startIdx, startIdx + PAGE_SIZE);

  const resetAction = onResetFilter ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onResetFilter}
      className="min-h-9 pointer-coarse:min-h-11"
    >
      Reset Filter
    </Button>
  ) : undefined;

  return (
    <ResponsiveDataView
      rows={pagedLogs}
      rowKey={(log) => log.id}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Riwayat Aktivitas',
        description: `${logs.length} catatan ditemukan`,
      }}
      emptyState={{
        icon: ScrollText,
        title: 'Belum ada aktivitas',
        message: 'Belum ada aktivitas yang cocok dengan filter saat ini.',
        action: resetAction,
      }}
      desktop={
        <DataTableCard
          title="Riwayat Aktivitas"
          description={`${logs.length} catatan ditemukan`}
          columns={[
            { label: 'Waktu' },
            { label: 'Pengguna' },
            { label: 'Modul' },
            { label: 'Operasi' },
            { label: 'Tabel' },
            { label: 'Opsi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={logs.length === 0}
          emptyIcon={ScrollText}
          emptyTitle="Belum ada aktivitas"
          emptyMessage="Belum ada aktivitas yang cocok dengan filter saat ini."
          emptyAction={resetAction}
        >
          {pagedLogs.map((log) => (
            <tr key={log.id} className="border-b transition-colors last:border-0 hover:bg-muted/40">
              <td className="px-4 py-3.5 whitespace-nowrap text-sm">{formatDate(log.createdAt)}</td>
              <td className="px-4 py-3.5 text-sm break-words">{log.user?.fullName ?? 'Sistem'}</td>
              <td className="px-4 py-3.5">
                <Badge variant="secondary">{log.module}</Badge>
              </td>
              <td className="px-4 py-3.5 text-sm font-medium">{log.action}</td>
              <td className="px-4 py-3.5 text-sm text-muted-foreground break-words">
                {log.tableName}
              </td>
              <td className="px-4 py-3.5 text-right">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSelectLog(log.id)}
                  className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  Detail
                </Button>
              </td>
            </tr>
          ))}
        </DataTableCard>
      }
      renderCard={(log) => (
        <DataCard
          title={log.action}
          subtitle={`${formatDate(log.createdAt)} · ${log.user?.fullName ?? 'Sistem'}`}
          badge={<Badge variant="secondary">{log.module}</Badge>}
          fields={[
            { label: 'Tabel', value: log.tableName || '-' },
            { label: 'Record ID', value: log.recordId || '-', className: 'font-mono break-all' },
          ]}
          primaryAction={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelectLog(log.id)}
              className="min-h-9 w-full gap-1.5 pointer-coarse:min-h-11"
            >
              <Eye className="size-3.5" aria-hidden="true" />
              Lihat Detail Log
            </Button>
          }
        />
      )}
      pagination={
        <TablePagination
          page={safePage}
          totalPages={totalPages}
          description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, logs.length)} dari ${logs.length} catatan`}
          onPageChange={setPage}
        />
      }
    />
  );
}
