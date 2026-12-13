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
import { ApplicationStatusBadge } from '@/components/organisms/application/ApplicationStatusBadge';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { ApplicationResponse, ApplicationStatusValue } from '@/types/api/application.types';
import { formatDate } from '@/utils/string.format';
import { AlertCircle, Eye, FileText, Loader2, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import Link from 'next/link';

export interface ReceptionistApplicationsSectionProps {
  applications: ApplicationResponse[];
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  searchQuery: string;
  statusFilter?: ApplicationStatusValue;
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  onSearch: (query: string) => void;
  onStatusFilter: (status: ApplicationStatusValue | undefined) => void;
  onRefresh: () => void;
  onResetFilter?: () => void;
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'Semua Status' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUBMITTED', label: 'Diajukan' },
  { value: 'UNDER_REVIEW', label: 'Sedang Ditinjau' },
  { value: 'RESUBMITTED', label: 'Diajukan Ulang' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'REJECTED', label: 'Ditolak' },
];

export function ReceptionistApplicationsSection({
  applications,
  isPending,
  isFetching,
  isError,
  errorMessage,
  searchQuery,
  statusFilter,
  page = 1,
  totalPages = 1,
  total,
  onPageChange,
  onSearch,
  onStatusFilter,
  onRefresh,
  onResetFilter,
}: ReceptionistApplicationsSectionProps) {
  const isInitialLoading = isPending && applications.length === 0;
  const hasFilter = Boolean(searchQuery || statusFilter);
  const totalCount = total ?? applications.length;

  const handleReset = () => {
    if (onResetFilter) {
      onResetFilter();
    } else {
      onSearch('');
      onStatusFilter(undefined);
    }
  };

  const emptyAction = hasFilter ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleReset}
      className="min-h-9 pointer-coarse:min-h-11"
    >
      <RotateCcw className="mr-1.5 size-3.5" />
      Reset Filter
    </Button>
  ) : undefined;

  return (
    <section className="flex flex-col gap-6">
      {/* Header */}
      <header className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center @2xl/main:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground @xl/main:text-2xl">Pengajuan Magang</h1>
          <p className="text-sm text-muted-foreground">
            Cari dan lihat detail pengajuan magang peserta.
          </p>
        </div>
        {onRefresh && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isFetching}
            className="min-h-9 w-full shrink-0 @xl/main:w-auto pointer-coarse:min-h-11"
          >
            <RefreshCw className={`mr-2 size-4 ${isFetching ? 'animate-spin' : ''}`} />
            Perbarui
          </Button>
        )}
      </header>

      {/* Filters */}
      <div className="flex flex-col gap-3 @2xl/main:flex-row @2xl/main:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Cari berdasarkan nama, email, NIM, nomor pengajuan…"
            aria-label="Cari pengajuan magang"
            className="h-9 pl-9 pr-10 text-base pointer-coarse:h-11 md:text-sm"
          />
          {isFetching ? (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          ) : searchQuery ? (
            <button
              type="button"
              onClick={() => onSearch('')}
              aria-label="Bersihkan kata kunci"
              className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-9"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter || 'all'}
            onValueChange={(value) =>
              onStatusFilter(value === 'all' ? undefined : (value as ApplicationStatusValue))
            }
          >
            <SelectTrigger className="h-9 w-full @2xl/main:w-48 pointer-coarse:h-11">
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="min-h-9 w-full @xl/main:w-auto pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset Filter
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {isInitialLoading ? (
        <Card>
          <TableLoader label="Memuat data pengajuan..." />
        </Card>
      ) : isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data pengajuan</p>
              <p className="break-words opacity-90">{errorMessage}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        </div>
      ) : (
        <ResponsiveDataView
          rows={applications}
          rowKey={(application) => application.id}
          tableBreakpoint="wide"
          compactHeader={{
            title: 'Daftar Pengajuan Magang',
            description: `${totalCount} pengajuan ditemukan`,
          }}
          emptyState={{
            icon: FileText,
            title: hasFilter ? 'Tidak ada hasil pencarian' : 'Belum ada pengajuan magang',
            message: hasFilter
              ? 'Tidak ada pengajuan yang sesuai dengan kata kunci atau status filter.'
              : 'Belum ada data pengajuan magang yang masuk.',
            action: emptyAction,
          }}
          desktop={
            <DataTableCard
              title="Daftar Pengajuan Magang"
              description={`${totalCount} pengajuan ditemukan`}
              columns={[
                { label: 'No. Pengajuan' },
                { label: 'Peserta' },
                { label: 'Instansi & Prodi' },
                { label: 'Mulai Magang' },
                { label: 'Status' },
                { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
              ]}
              isEmpty={applications.length === 0}
              emptyIcon={FileText}
              emptyTitle={hasFilter ? 'Tidak ada hasil pencarian' : 'Belum ada pengajuan magang'}
              emptyMessage={
                hasFilter
                  ? 'Tidak ada pengajuan yang sesuai dengan kata kunci atau status filter.'
                  : 'Belum ada data pengajuan magang yang masuk.'
              }
              emptyAction={emptyAction}
            >
              {applications.map((application) => (
                <tr
                  key={application.id}
                  className="border-b transition-colors last:border-0 hover:bg-muted/40"
                >
                  <td className="px-4 py-3.5 font-mono text-xs font-medium break-all">
                    {application.applicationNumber || '-'}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium break-words">
                        {application.internProfile?.user?.fullName || '-'}
                      </span>
                      <span className="text-xs text-muted-foreground break-all">
                        {application.internProfile?.user?.email || '-'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex min-w-0 flex-col text-xs">
                      <span className="font-medium text-foreground break-words">
                        {application.internProfile?.institution?.name || '-'}
                      </span>
                      <span className="text-muted-foreground break-words">
                        {[
                          application.internProfile?.studentNumber,
                          application.internProfile?.major?.name,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-sm">
                    {formatDate(application.requestedStartDate ?? null)}
                  </td>
                  <td className="px-4 py-3.5">
                    <ApplicationStatusBadge status={application.status} />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
                    >
                      <Link href={`/receptionist/applications/${application.id}`}>
                        <Eye className="size-3.5" />
                        Detail
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </DataTableCard>
          }
          renderCard={(application) => (
            <DataCard
              title={application.internProfile?.user?.fullName || '-'}
              subtitle={
                application.applicationNumber ? `No: ${application.applicationNumber}` : undefined
              }
              badge={<ApplicationStatusBadge status={application.status} />}
              fields={[
                {
                  label: 'Email',
                  value: application.internProfile?.user?.email || '-',
                  className: 'break-all',
                },
                {
                  label: 'Instansi & NIM',
                  value: [
                    application.internProfile?.institution?.name,
                    application.internProfile?.studentNumber,
                  ]
                    .filter(Boolean)
                    .join(' · '),
                },
                {
                  label: 'Rencana Mulai',
                  value: formatDate(application.requestedStartDate ?? null),
                },
              ]}
              primaryAction={
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="min-h-9 w-full gap-1.5 pointer-coarse:min-h-11"
                >
                  <Link href={`/receptionist/applications/${application.id}`}>
                    <Eye className="size-3.5" />
                    Lihat Detail
                  </Link>
                </Button>
              }
            />
          )}
          pagination={
            onPageChange ? (
              <TablePagination
                page={page}
                totalPages={totalPages}
                description={`Halaman ${page} dari ${totalPages} (${totalCount} pengajuan)`}
                onPageChange={onPageChange}
              />
            ) : undefined
          }
        />
      )}
    </section>
  );
}
