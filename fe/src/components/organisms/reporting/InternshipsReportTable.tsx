'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import { ReportError } from '@/components/organisms/reporting/ReportError';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { InternshipReportRow } from '@/types/api/reporting.types';
import { formatDate } from '@/utils/string.format';
import { RotateCcw, Search, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

export interface InternshipsReportTableProps {
  rows: InternshipReportRow[];
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

const STATUS_TAGS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'IN_PROGRESS', label: 'Aktif' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'PENDING', label: 'Menunggu' },
];

/**
 * InternshipsReportTable — organism tabel laporan peserta magang (tab Peserta Magang)
 * dilengkapi dengan pencarian, filter tag status, presenter kartu mobile/tablet, dan paginasi.
 */
export function InternshipsReportTable({
  rows,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: InternshipsReportTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [page, setPage] = useState(1);

  const filteredRows = useMemo(() => {
    let result = rows;

    if (selectedStatus !== 'ALL') {
      result = result.filter((row) => row.status?.toUpperCase() === selectedStatus.toUpperCase());
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((row) => {
        const intern = row.intern?.toLowerCase() ?? '';
        const email = row.email?.toLowerCase() ?? '';
        const studentNumber = row.studentNumber?.toLowerCase() ?? '';
        const inst = row.institution?.toLowerCase() ?? '';
        const major = row.major?.toLowerCase() ?? '';
        const dept = row.department?.toLowerCase() ?? '';
        const office = row.office?.toLowerCase() ?? '';
        const supervisor = row.supervisor?.toLowerCase() ?? '';
        return (
          intern.includes(q) ||
          email.includes(q) ||
          studentNumber.includes(q) ||
          inst.includes(q) ||
          major.includes(q) ||
          dept.includes(q) ||
          office.includes(q) ||
          supervisor.includes(q)
        );
      });
    }

    return result;
  }, [rows, selectedStatus, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const handleReset = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    setPage(1);
  };

  if (isPending)
    return (
      <Card>
        <TableLoader label="Memuat laporan peserta magang..." />
      </Card>
    );
  if (isError) return <ReportError message={errorMessage} onRetry={onRetry} />;

  const hasFilter = Boolean(searchQuery || selectedStatus !== 'ALL');
  const emptyTitle = hasFilter ? 'Peserta Tidak Ditemukan' : 'Belum Ada Peserta Magang';
  const emptyMessage = hasFilter
    ? 'Tidak ada peserta magang yang cocok dengan kata kunci atau filter status yang dipilih.'
    : 'Belum ada data peserta magang yang tercatat di sistem.';
  const emptyAction = hasFilter ? (
    <Button
      variant="outline"
      size="sm"
      onClick={handleReset}
      className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs"
    >
      <RotateCcw className="size-3.5" />
      Reset Pencarian
    </Button>
  ) : undefined;

  const rangeStart = filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredRows.length);

  return (
    <div className="flex flex-col gap-4">
      {/* ─── Toolbar Pencarian & Tag Status ─── */}
      <div className="flex flex-col gap-3 @3xl/main:flex-row @3xl/main:items-center @3xl/main:justify-between bg-card p-4 rounded-xl border shadow-xs">
        <div className="relative flex-1 @3xl/main:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, NIM, universitas, jurusan, departemen, mentor..."
            className="pl-9 pr-10 h-9 pointer-coarse:h-11 text-base md:text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => {
                setSearchQuery('');
                setPage(1);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex size-7 pointer-coarse:size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none @3xl/main:flex-wrap">
          <span className="mr-1 hidden shrink-0 text-xs font-medium text-muted-foreground sm:inline">
            Status:
          </span>
          {STATUS_TAGS.map((tag) => {
            const isActive = selectedStatus === tag.value;
            return (
              <button
                type="button"
                key={tag.value}
                onClick={() => {
                  setSelectedStatus(tag.value);
                  setPage(1);
                }}
                className={`min-h-8 shrink-0 pointer-coarse:min-h-11 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {tag.label}
              </button>
            );
          })}

          {hasFilter && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="min-h-8 shrink-0 pointer-coarse:min-h-11 text-xs text-muted-foreground gap-1 px-2.5"
            >
              <RotateCcw className="size-3" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* ─── Tabel / Kartu Peserta Magang ─── */}
      <ResponsiveDataView
        rows={pagedRows}
        rowKey={(row) => `${row.email}-${row.actualStartDate ?? row.intern}`}
        tableBreakpoint="wide"
        compactHeader={{
          title: 'Laporan Peserta Magang',
          description: `Menampilkan ${filteredRows.length} dari ${rows.length} peserta magang`,
        }}
        emptyState={{
          icon: Users,
          title: emptyTitle,
          message: emptyMessage,
          action: emptyAction,
        }}
        desktop={
          <DataTableCard
            title="Laporan Peserta Magang"
            description={`Menampilkan ${filteredRows.length} dari ${rows.length} peserta magang`}
            columns={[
              { label: 'Magang' },
              { label: 'Instansi' },
              { label: 'Jurusan' },
              { label: 'Departemen' },
              { label: 'Mentor' },
              { label: 'Periode' },
              { label: 'Status' },
            ]}
            isEmpty={pagedRows.length === 0}
            emptyIcon={Users}
            emptyTitle={emptyTitle}
            emptyMessage={emptyMessage}
            emptyAction={emptyAction}
          >
            {pagedRows.map((row) => (
              <tr
                key={`${row.email}-${row.actualStartDate ?? row.intern}`}
                className="border-b last:border-0 hover:bg-muted/40 transition-colors"
              >
                <td className="px-4 py-4">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">{row.intern}</span>
                    <span className="text-xs text-muted-foreground">
                      {row.studentNumber ? `${row.studentNumber} • ` : ''}
                      {row.email}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-4 text-muted-foreground">{row.institution}</td>
                <td className="px-4 py-4 text-muted-foreground">{row.major}</td>
                <td className="px-4 py-4">
                  <span className="font-medium text-foreground">{row.department}</span>
                  {row.office && (
                    <span className="text-xs text-muted-foreground block">{row.office}</span>
                  )}
                </td>
                <td className="px-4 py-4 text-muted-foreground">{row.supervisor}</td>
                <td className="px-4 py-4">
                  <div className="flex flex-col gap-0.5 whitespace-nowrap">
                    <span>{formatDate(row.actualStartDate)}</span>
                    <span className="text-xs text-muted-foreground">
                      s.d. {formatDate(row.actualEndDate)}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <StatusBadge status={row.status} />
                </td>
              </tr>
            ))}
          </DataTableCard>
        }
        renderCard={(row) => (
          <DataCard
            title={row.intern}
            subtitle={row.studentNumber ? `${row.studentNumber} • ${row.email}` : row.email}
            badge={<StatusBadge status={row.status} />}
            fields={[
              {
                label: 'Instansi & Jurusan',
                value: `${row.institution || '-'} (${row.major || '-'})`,
              },
              {
                label: 'Penempatan',
                value: row.office ? `${row.department} • ${row.office}` : row.department,
              },
              { label: 'Mentor Pembimbing', value: row.supervisor || '-' },
              {
                label: 'Periode Magang',
                value: `${formatDate(row.actualStartDate)} s.d. ${formatDate(row.actualEndDate)}`,
              },
            ]}
          />
        )}
        pagination={
          totalPages > 1 ? (
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              description={
                <span>
                  Menampilkan {rangeStart} - {rangeEnd} dari{' '}
                  <strong className="font-semibold text-foreground">{filteredRows.length}</strong>{' '}
                  peserta magang
                </span>
              }
              onPageChange={setPage}
            />
          ) : undefined
        }
      />
    </div>
  );
}
