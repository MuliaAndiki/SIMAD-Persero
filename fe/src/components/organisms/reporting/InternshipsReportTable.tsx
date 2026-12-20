'use client';

import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { FilteredExcelExportDialog } from '@/components/organisms/reporting/FilteredExcelExportDialog';
import { ReportError } from '@/components/organisms/reporting/ReportError';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import Api from '@/services/props.service';
import type { OfficeResponse } from '@/types/api/office.types';
import type { InternshipReportQuery, InternshipReportRow } from '@/types/api/reporting.types';
import { formatDate } from '@/utils/string.format';
import { FileSpreadsheet, RotateCcw, Search, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

const PAGE_SIZE = 10;

export interface InternshipsReportTableProps {
  rows: InternshipReportRow[];
  offices?: OfficeResponse[];
  departments?: Array<{ id: string; name: string | null }>;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

const STATUS_TAGS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'PENDING', label: 'Menunggu Masuk' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'CERTIFICATE_GENERATED', label: 'Sertifikat Terbit' },
  { value: 'ARCHIVED', label: 'Sudah Diarsipkan' },
];

/**
 * InternshipsReportTable — tabel laporan peserta magang dengan filter status aktual,
 * kantor, departemen, dialog ekspor Excel terfilter, dan kartu responsif.
 */
export function InternshipsReportTable({
  rows,
  offices = [],
  departments = [],
  isPending,
  isError,
  errorMessage,
  onRetry,
}: InternshipsReportTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedOfficeId, setSelectedOfficeId] = useState('ALL');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('ALL');
  const [page, setPage] = useState(1);

  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportFilters, setExportFilters] = useState<InternshipReportQuery>({});
  const [isExporting, setIsExporting] = useState(false);

  const selectedOfficeName = useMemo(
    () => offices.find((o) => o.id === selectedOfficeId)?.name ?? null,
    [offices, selectedOfficeId],
  );
  const selectedDepartmentName = useMemo(
    () => departments.find((d) => d.id === selectedDepartmentId)?.name ?? null,
    [departments, selectedDepartmentId],
  );

  const filteredRows = useMemo(() => {
    let result = rows;

    if (selectedStatus !== 'ALL') {
      result = result.filter((row) => row.status?.toUpperCase() === selectedStatus);
    }
    if (selectedOfficeName) {
      result = result.filter((row) => row.office === selectedOfficeName);
    }
    if (selectedDepartmentName) {
      result = result.filter((row) => row.department === selectedDepartmentName);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((row) =>
        [
          row.intern,
          row.email,
          row.studentNumber,
          row.institution,
          row.major,
          row.department,
          row.office,
          row.supervisor,
        ].some((val) => val?.toLowerCase().includes(q)),
      );
    }

    return result;
  }, [rows, selectedStatus, selectedOfficeName, selectedDepartmentName, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const handleReset = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    setSelectedOfficeId('ALL');
    setSelectedDepartmentId('ALL');
    setPage(1);
  };

  const handleOpenExportDialog = () => {
    setExportFilters({
      status: selectedStatus !== 'ALL' ? selectedStatus : 'ALL',
      officeLocationId: selectedOfficeId !== 'ALL' ? selectedOfficeId : undefined,
      departmentId: selectedDepartmentId !== 'ALL' ? selectedDepartmentId : undefined,
      search: searchQuery.trim() || undefined,
    });
    setExportDialogOpen(true);
  };

  const handleConfirmExport = async () => {
    try {
      setIsExporting(true);
      await Api.Reporting.DownloadInternshipsExcel({
        status: exportFilters.status !== 'ALL' ? exportFilters.status : undefined,
        officeLocationId: exportFilters.officeLocationId,
        departmentId: exportFilters.departmentId,
        search: exportFilters.search,
      });
      toast.success('File Excel laporan peserta magang berhasil diunduh.');
      setExportDialogOpen(false);
    } catch {
      toast.error('Gagal mengekspor laporan peserta magang ke Excel.');
    } finally {
      setIsExporting(false);
    }
  };

  if (isPending)
    return (
      <Card>
        <TableLoader label="Memuat laporan peserta magang..." />
      </Card>
    );
  if (isError) return <ReportError message={errorMessage} onRetry={onRetry} />;

  const hasFilter = Boolean(
    searchQuery ||
      selectedStatus !== 'ALL' ||
      selectedOfficeId !== 'ALL' ||
      selectedDepartmentId !== 'ALL',
  );
  const emptyTitle = hasFilter ? 'Peserta Tidak Ditemukan' : 'Belum Ada Peserta Magang';
  const emptyMessage = hasFilter
    ? 'Tidak ada peserta magang yang cocok dengan kata kunci atau filter yang dipilih.'
    : 'Belum ada data peserta magang yang tercatat di sistem.';
  const emptyAction = hasFilter ? (
    <Button
      variant="outline"
      size="sm"
      onClick={handleReset}
      className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs"
    >
      <RotateCcw className="size-3.5" />
      Reset Filter
    </Button>
  ) : undefined;

  const rangeStart = filteredRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredRows.length);

  const exportScopeChips: string[] = [
    `Status: ${STATUS_TAGS.find((t) => t.value === (exportFilters.status ?? 'ALL'))?.label ?? 'Semua'}`,
    ...(exportFilters.officeLocationId
      ? [`Kantor: ${offices.find((o) => o.id === exportFilters.officeLocationId)?.name ?? '-'}`]
      : []),
    ...(exportFilters.departmentId
      ? [`Departemen: ${departments.find((d) => d.id === exportFilters.departmentId)?.name ?? '-'}`]
      : []),
    ...(exportFilters.search ? [`Kata kunci: "${exportFilters.search}"`] : []),
  ];

  const activeExportButtonLabel =
    selectedStatus !== 'ALL'
      ? `Ekspor Excel (${STATUS_TAGS.find((t) => t.value === selectedStatus)?.label ?? selectedStatus})`
      : 'Ekspor Excel (.xlsx)';

  return (
    <div className="flex flex-col gap-4">
      {/* ─── Toolbar Pencarian, Filter & Ekspor ─── */}
      <Card className="gap-3 p-3 sm:p-4 shadow-xs">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 @3xl/main:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, NIM, kampus, jurusan, departemen, mentor..."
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

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenExportDialog}
            disabled={isExporting}
            className="min-h-9 shrink-0 gap-1.5 text-xs pointer-coarse:min-h-11"
          >
            <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{activeExportButtonLabel}</span>
          </Button>
        </div>

        {(offices.length > 0 || departments.length > 0) && (
          <div className="grid grid-cols-1 gap-2.5 border-t pt-2.5 sm:grid-cols-2">
            <Select
              value={selectedOfficeId}
              onValueChange={(val) => {
                setSelectedOfficeId(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full h-9 pointer-coarse:h-11 text-xs">
                <SelectValue placeholder="Semua Kantor PLN" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Kantor PLN</SelectItem>
                {offices.map((office) => (
                  <SelectItem key={office.id} value={office.id}>
                    {office.name ?? '-'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedDepartmentId}
              onValueChange={(val) => {
                setSelectedDepartmentId(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full h-9 pointer-coarse:h-11 text-xs">
                <SelectValue placeholder="Semua Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Departemen</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name ?? '-'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t pt-2.5 pb-0.5 scrollbar-none sm:flex-wrap">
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
                className={`min-h-8 shrink-0 pointer-coarse:min-h-11 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium transition-colors ${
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
      </Card>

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

      <FilteredExcelExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        title="Ekspor Laporan Peserta Magang (.xlsx)"
        description="Pilih status magang (misalnya hanya yang sudah diarsipkan atau sedang aktif), kantor, serta departemen sebelum mengunduh."
        activeScopeSummary={exportScopeChips}
        isExporting={isExporting}
        onConfirmExport={handleConfirmExport}
        quickPresets={[
          {
            id: 'intern-archived',
            label: 'Sudah Diarsipkan Saja',
            active: exportFilters.status === 'ARCHIVED',
            onSelect: () => setExportFilters((prev) => ({ ...prev, status: 'ARCHIVED' })),
          },
          {
            id: 'intern-active',
            label: 'Peserta Aktif Saja',
            active: exportFilters.status === 'ACTIVE',
            onSelect: () => setExportFilters((prev) => ({ ...prev, status: 'ACTIVE' })),
          },
          {
            id: 'intern-completed',
            label: 'Selesai Magang',
            active: exportFilters.status === 'COMPLETED',
            onSelect: () => setExportFilters((prev) => ({ ...prev, status: 'COMPLETED' })),
          },
          {
            id: 'intern-all',
            label: 'Semua Peserta',
            active: (exportFilters.status ?? 'ALL') === 'ALL',
            onSelect: () => setExportFilters((prev) => ({ ...prev, status: 'ALL' })),
          },
        ]}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="exp-intern-status"
              className="text-xs font-medium text-muted-foreground"
            >
              Status Magang
            </label>
            <Select
              value={exportFilters.status ?? 'ALL'}
              onValueChange={(val) => setExportFilters((prev) => ({ ...prev, status: val }))}
            >
              <SelectTrigger id="exp-intern-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_TAGS.map((tag) => (
                  <SelectItem key={tag.value} value={tag.value}>
                    {tag.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="exp-intern-office"
              className="text-xs font-medium text-muted-foreground"
            >
              Kantor PLN
            </label>
            <Select
              value={exportFilters.officeLocationId ?? 'ALL'}
              onValueChange={(val) =>
                setExportFilters((prev) => ({
                  ...prev,
                  officeLocationId: val === 'ALL' ? undefined : val,
                }))
              }
            >
              <SelectTrigger id="exp-intern-office" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Kantor</SelectItem>
                {offices.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name ?? '-'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-intern-dept" className="text-xs font-medium text-muted-foreground">
              Departemen
            </label>
            <Select
              value={exportFilters.departmentId ?? 'ALL'}
              onValueChange={(val) =>
                setExportFilters((prev) => ({
                  ...prev,
                  departmentId: val === 'ALL' ? undefined : val,
                }))
              }
            >
              <SelectTrigger id="exp-intern-dept" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Departemen</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name ?? '-'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </FilteredExcelExportDialog>
    </div>
  );
}
