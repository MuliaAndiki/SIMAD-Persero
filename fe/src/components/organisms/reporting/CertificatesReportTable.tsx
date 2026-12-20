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
import { CertificateRetentionCountdown } from '@/components/organisms/certificate/CertificateRetentionCountdown';
import { FilteredExcelExportDialog } from '@/components/organisms/reporting/FilteredExcelExportDialog';
import { ReportError } from '@/components/organisms/reporting/ReportError';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import Api from '@/services/props.service';
import type { OfficeResponse } from '@/types/api/office.types';
import type {
  CertificateReportQuery,
  CertificateReportRow,
  CertificateRetentionFilter,
} from '@/types/api/reporting.types';
import { buildPublicVerifyPath, getCertificateRetentionState } from '@/utils/certificate-retention';
import { formatDate } from '@/utils/string.format';
import { ExternalLink, FileCheck2, FileSpreadsheet, RotateCcw, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

const PAGE_SIZE = 10;

export interface CertificatesReportTableProps {
  rows: CertificateReportRow[];
  offices?: OfficeResponse[];
  departments?: Array<{ id: string; name: string | null }>;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

const RETENTION_TAGS: Array<{ value: CertificateRetentionFilter; label: string }> = [
  { value: 'ALL', label: 'Semua Retensi' },
  { value: 'ACTIVE', label: 'Aktif di R2' },
  { value: 'WARNING', label: 'Segera Kedaluwarsa (<=3h)' },
  { value: 'EXPIRED', label: 'PDF R2 Terkunci (>15h)' },
];

const INTERNSHIP_STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua Status Magang' },
  { value: 'ARCHIVED', label: 'Sudah Diarsipkan Saja' },
  { value: 'CERTIFICATE_GENERATED', label: 'Sertifikat Terbit (<60h)' },
  { value: 'COMPLETED', label: 'Selesai Magang' },
];

function mapRetentionToneToFilter(
  row: CertificateReportRow,
): Exclude<CertificateRetentionFilter, 'ALL'> {
  const retention = getCertificateRetentionState({
    fileExpiresAt: row.fileExpiresAt,
    fileDeletedAt: row.fileDeletedAt,
    generatedAt: row.generatedAt,
  });
  if (retention.tone === 'expired') return 'EXPIRED';
  if (retention.tone === 'warning') return 'WARNING';
  return 'ACTIVE';
}

/**
 * CertificatesReportTable — tabel laporan sertifikat (tab Sertifikat)
 * dengan filter retensi R2, status arsip, departemen, dialog ekspor Excel,
 * dan pewarnaan pill retensi ramah Dark Mode.
 */
export function CertificatesReportTable({
  rows,
  offices = [],
  departments = [],
  isPending,
  isError,
  errorMessage,
  onRetry,
}: CertificatesReportTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [retentionFilter, setRetentionFilter] = useState<CertificateRetentionFilter>('ALL');
  const [selectedInternshipStatus, setSelectedInternshipStatus] = useState('ALL');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('ALL');
  const [page, setPage] = useState(1);

  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportFilters, setExportFilters] = useState<CertificateReportQuery>({
    retentionStatus: 'ALL',
  });
  const [isExporting, setIsExporting] = useState(false);

  const selectedDepartmentName = useMemo(
    () => departments.find((d) => d.id === selectedDepartmentId)?.name ?? null,
    [departments, selectedDepartmentId],
  );

  const filteredRows = useMemo(() => {
    let result = rows;

    if (retentionFilter !== 'ALL') {
      result = result.filter((row) => mapRetentionToneToFilter(row) === retentionFilter);
    }
    if (selectedInternshipStatus !== 'ALL') {
      result = result.filter(
        (row) => row.internshipStatus?.toUpperCase() === selectedInternshipStatus,
      );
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
          row.certificateNumber,
          row.verificationToken ?? '',
          row.department,
          row.generatedBy,
        ].some((val) => val.toLowerCase().includes(q)),
      );
    }

    return result;
  }, [rows, retentionFilter, selectedInternshipStatus, selectedDepartmentName, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const handleReset = () => {
    setSearchQuery('');
    setRetentionFilter('ALL');
    setSelectedInternshipStatus('ALL');
    setSelectedDepartmentId('ALL');
    setPage(1);
  };

  const handleOpenExportDialog = () => {
    setExportFilters({
      retentionStatus: retentionFilter,
      internshipStatus: selectedInternshipStatus,
      departmentId: selectedDepartmentId !== 'ALL' ? selectedDepartmentId : undefined,
      search: searchQuery.trim() || undefined,
    });
    setExportDialogOpen(true);
  };

  const handleConfirmExport = async () => {
    try {
      setIsExporting(true);
      await Api.Reporting.DownloadCertificatesExcel({
        retentionStatus:
          exportFilters.retentionStatus && exportFilters.retentionStatus !== 'ALL'
            ? exportFilters.retentionStatus
            : undefined,
        internshipStatus:
          exportFilters.internshipStatus && exportFilters.internshipStatus !== 'ALL'
            ? exportFilters.internshipStatus
            : undefined,
        departmentId: exportFilters.departmentId,
        officeLocationId: exportFilters.officeLocationId,
        search: exportFilters.search,
      });
      toast.success('File Excel laporan sertifikat berhasil diunduh.');
      setExportDialogOpen(false);
    } catch {
      toast.error('Gagal mengekspor laporan sertifikat ke Excel.');
    } finally {
      setIsExporting(false);
    }
  };

  if (isPending)
    return (
      <Card>
        <TableLoader label="Memuat laporan sertifikat..." />
      </Card>
    );
  if (isError) return <ReportError message={errorMessage} onRetry={onRetry} />;

  const hasFilter = Boolean(
    searchQuery ||
      retentionFilter !== 'ALL' ||
      selectedInternshipStatus !== 'ALL' ||
      selectedDepartmentId !== 'ALL',
  );
  const emptyTitle = hasFilter ? 'Sertifikat Tidak Ditemukan' : 'Belum Ada Sertifikat';
  const emptyMessage = hasFilter
    ? 'Tidak ada sertifikat yang cocok dengan filter atau kata kunci yang dipilih.'
    : 'Belum ada sertifikat yang diterbitkan.';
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
    `Retensi: ${RETENTION_TAGS.find((t) => t.value === (exportFilters.retentionStatus ?? 'ALL'))?.label ?? 'Semua'}`,
    ...(exportFilters.internshipStatus && exportFilters.internshipStatus !== 'ALL'
      ? [
          `Status: ${INTERNSHIP_STATUS_FILTER_OPTIONS.find((o) => o.value === exportFilters.internshipStatus)?.label ?? exportFilters.internshipStatus}`,
        ]
      : []),
    ...(exportFilters.officeLocationId
      ? [`Kantor: ${offices.find((o) => o.id === exportFilters.officeLocationId)?.name ?? '-'}`]
      : []),
    ...(exportFilters.departmentId
      ? [`Departemen: ${departments.find((d) => d.id === exportFilters.departmentId)?.name ?? '-'}`]
      : []),
    ...(exportFilters.search ? [`Kata kunci: "${exportFilters.search}"`] : []),
  ];

  const activeExportButtonLabel =
    selectedInternshipStatus === 'ARCHIVED'
      ? 'Ekspor Excel (Arsip)'
      : retentionFilter !== 'ALL'
        ? `Ekspor Excel (${RETENTION_TAGS.find((t) => t.value === retentionFilter)?.label ?? retentionFilter})`
        : 'Ekspor Excel (.xlsx)';

  return (
    <div className="flex flex-col gap-4">
      {/* ─── Toolbar Pencarian, Filter Retensi/Status & Ekspor ─── */}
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
              placeholder="Cari nama, email, no. sertifikat, atau kode QR..."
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

        <div className="grid grid-cols-1 gap-2.5 border-t pt-2.5 sm:grid-cols-2">
          <Select
            value={selectedInternshipStatus}
            onValueChange={(val) => {
              setSelectedInternshipStatus(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full h-9 pointer-coarse:h-11 text-xs">
              <SelectValue placeholder="Semua Status Magang" />
            </SelectTrigger>
            <SelectContent>
              {INTERNSHIP_STATUS_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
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

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t pt-2.5 pb-0.5 scrollbar-none sm:flex-wrap">
          <span className="mr-1 hidden shrink-0 text-xs font-medium text-muted-foreground sm:inline">
            Retensi R2:
          </span>
          {RETENTION_TAGS.map((tag) => {
            const isActive = retentionFilter === tag.value;
            return (
              <button
                type="button"
                key={tag.value}
                onClick={() => {
                  setRetentionFilter(tag.value);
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

      <ResponsiveDataView
        rows={pagedRows}
        rowKey={(row) => row.id || row.certificateNumber}
        tableBreakpoint="wide"
        compactHeader={{
          title: 'Laporan Sertifikat',
          description: `Menampilkan ${filteredRows.length} dari ${rows.length} sertifikat diterbitkan`,
        }}
        emptyState={{
          icon: FileCheck2,
          title: emptyTitle,
          message: emptyMessage,
          action: emptyAction,
        }}
        desktop={
          <DataTableCard
            title="Laporan Sertifikat"
            description={`Menampilkan ${filteredRows.length} dari ${rows.length} sertifikat diterbitkan`}
            columns={[
              { label: 'No. Sertifikat' },
              { label: 'Magang' },
              { label: 'Departemen' },
              { label: 'Diterbitkan' },
              { label: 'Kode QR & Retensi R2' },
              { label: 'Oleh' },
            ]}
            isEmpty={pagedRows.length === 0}
            emptyIcon={FileCheck2}
            emptyTitle={emptyTitle}
            emptyMessage={emptyMessage}
            emptyAction={emptyAction}
          >
            {pagedRows.map((row) => (
              <tr
                key={row.id || row.certificateNumber}
                className="border-b last:border-0 hover:bg-muted/40 transition-colors"
              >
                <td className="px-4 py-4 font-mono text-xs font-semibold break-all text-foreground">
                  {row.certificateNumber}
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-col items-start gap-1">
                    <span className="font-medium text-foreground">{row.intern}</span>
                    <span className="text-xs text-muted-foreground break-all">{row.email}</span>
                    {row.internshipStatus === 'ARCHIVED' && (
                      <StatusBadge status={row.internshipStatus} />
                    )}
                  </div>
                </td>
                <td className="px-4 py-4">
                  <span className="text-foreground">{row.department}</span>
                  {row.office && (
                    <span className="block text-xs text-muted-foreground">{row.office}</span>
                  )}
                </td>
                <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                  {formatDate(row.generatedAt)}
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-col items-start gap-1.5">
                    {row.verificationToken && (
                      <Link
                        href={buildPublicVerifyPath(row.verificationToken, '/hr_admin/reports')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-primary hover:underline break-all"
                      >
                        <span>{row.verificationToken}</span>
                        <ExternalLink className="size-3 shrink-0" />
                      </Link>
                    )}
                    <CertificateRetentionCountdown
                      variant="compact"
                      fileExpiresAt={row.fileExpiresAt}
                      fileDeletedAt={row.fileDeletedAt}
                      generatedAt={row.generatedAt}
                    />
                  </div>
                </td>
                <td className="px-4 py-4 text-muted-foreground">{row.generatedBy}</td>
              </tr>
            ))}
          </DataTableCard>
        }
        renderCard={(row) => (
          <DataCard
            title={row.intern}
            subtitle={`${row.certificateNumber} • ${row.email}`}
            badge={
              <CertificateRetentionCountdown
                variant="compact"
                fileExpiresAt={row.fileExpiresAt}
                fileDeletedAt={row.fileDeletedAt}
                generatedAt={row.generatedAt}
              />
            }
            fields={[
              { label: 'Departemen', value: row.department },
              { label: 'Kode QR', value: row.verificationToken || '-' },
              { label: 'Tanggal Terbit', value: formatDate(row.generatedAt) },
              { label: 'Diterbitkan Oleh', value: row.generatedBy },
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
                  sertifikat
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
        title="Ekspor Laporan Sertifikat (.xlsx)"
        description="Pilih status retensi PDF, status arsip alumni, kantor, serta departemen sebelum mengunduh file Excel."
        activeScopeSummary={exportScopeChips}
        isExporting={isExporting}
        onConfirmExport={handleConfirmExport}
        quickPresets={[
          {
            id: 'cert-archived',
            label: 'Khusus Alumni Diarsipkan',
            active: exportFilters.internshipStatus === 'ARCHIVED',
            onSelect: () => setExportFilters((prev) => ({ ...prev, internshipStatus: 'ARCHIVED' })),
          },
          {
            id: 'cert-expired',
            label: 'PDF R2 Terkunci',
            active: exportFilters.retentionStatus === 'EXPIRED',
            onSelect: () => setExportFilters((prev) => ({ ...prev, retentionStatus: 'EXPIRED' })),
          },
          {
            id: 'cert-active',
            label: 'Aktif di R2',
            active: exportFilters.retentionStatus === 'ACTIVE',
            onSelect: () => setExportFilters((prev) => ({ ...prev, retentionStatus: 'ACTIVE' })),
          },
          {
            id: 'cert-all',
            label: 'Semua Sertifikat',
            active:
              (exportFilters.retentionStatus ?? 'ALL') === 'ALL' &&
              (exportFilters.internshipStatus ?? 'ALL') === 'ALL',
            onSelect: () =>
              setExportFilters((prev) => ({
                ...prev,
                retentionStatus: 'ALL',
                internshipStatus: 'ALL',
              })),
          },
        ]}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="exp-cert-retention"
              className="text-xs font-medium text-muted-foreground"
            >
              Status Retensi PDF R2
            </label>
            <Select
              value={exportFilters.retentionStatus ?? 'ALL'}
              onValueChange={(val) =>
                setExportFilters((prev) => ({
                  ...prev,
                  retentionStatus: val as CertificateRetentionFilter,
                }))
              }
            >
              <SelectTrigger id="exp-cert-retention" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RETENTION_TAGS.map((tag) => (
                  <SelectItem key={tag.value} value={tag.value}>
                    {tag.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-cert-status" className="text-xs font-medium text-muted-foreground">
              Status Magang / Arsip
            </label>
            <Select
              value={exportFilters.internshipStatus ?? 'ALL'}
              onValueChange={(val) =>
                setExportFilters((prev) => ({ ...prev, internshipStatus: val }))
              }
            >
              <SelectTrigger id="exp-cert-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INTERNSHIP_STATUS_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-cert-office" className="text-xs font-medium text-muted-foreground">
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
              <SelectTrigger id="exp-cert-office" className="w-full">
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
            <label htmlFor="exp-cert-dept" className="text-xs font-medium text-muted-foreground">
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
              <SelectTrigger id="exp-cert-dept" className="w-full">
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
