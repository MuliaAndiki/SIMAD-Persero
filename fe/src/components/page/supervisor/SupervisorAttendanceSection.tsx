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
import { AttendanceMethodBadge } from '@/components/organisms/attendance/AttendanceMethodBadge';
import { OverrideAttendanceModal } from '@/components/organisms/attendance/OverrideAttendanceModal';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { AttendanceSupervisorRow } from '@/types/api/attendance.types';
import { formatDate, formatDateTime } from '@/utils/string.format';
import {
  AlertCircle,
  Calendar,
  CalendarCheck2,
  Edit3,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

export type DateFilterMode = 'today' | 'yesterday' | 'custom';

export interface SupervisorAttendanceSectionState {
  isPending: boolean;
  isFetching?: boolean;
  isOverridePending?: boolean;
  isError: boolean;
  errorMessage?: string;
  rows: AttendanceSupervisorRow[];
  allRowsCount: number;
  searchQuery: string;
  dateFilterMode: DateFilterMode;
  customDate: string;
  activeDate: string;
}

export interface SupervisorAttendanceSectionActions {
  onSearch: (value: string) => void;
  onDateFilterModeChange: (mode: DateFilterMode) => void;
  onCustomDateChange: (date: string) => void;
  onResetFilters: () => void;
  onRefresh?: () => void;
  onOverrideSubmit: (
    attendanceId: string,
    data: { type: 'CHECK_IN' | 'CHECK_OUT' | 'INVALID'; time?: string; reason: string },
  ) => Promise<void>;
}

export interface SupervisorAttendanceSectionProps {
  state: SupervisorAttendanceSectionState;
  actions: SupervisorAttendanceSectionActions;
}

const PAGE_SIZE = 10;

export function SupervisorAttendanceSection({ state, actions }: SupervisorAttendanceSectionProps) {
  const [selectedAttendanceId, setSelectedAttendanceId] = useState<string | null>(null);
  const [selectedInternName, setSelectedInternName] = useState<string | undefined>();
  const [page, setPage] = useState(1);

  const handleOpenOverride = (attendanceId: string, internName?: string) => {
    setSelectedAttendanceId(attendanceId);
    setSelectedInternName(internName);
  };

  const handleSearchChange = (value: string) => {
    setPage(1);
    actions.onSearch(value);
  };

  const handleDateModeChange = (mode: DateFilterMode) => {
    setPage(1);
    actions.onDateFilterModeChange(mode);
  };

  const handleCustomDateChange = (date: string) => {
    setPage(1);
    actions.onCustomDateChange(date);
  };

  const handleReset = () => {
    setPage(1);
    actions.onResetFilters();
  };

  const totalPages = Math.max(1, Math.ceil(state.rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return state.rows.slice(start, start + PAGE_SIZE);
  }, [state.rows, currentPage]);

  const buildRowActions = (row: AttendanceSupervisorRow): RowActionItem[] => {
    const att = row.todayAttendance;
    if (!att?.id) return [];
    const internName = row.internship.intern?.fullName ?? 'Peserta';
    return [
      {
        key: 'detail',
        label: 'Lihat Absen',
        icon: CalendarCheck2,
        href: `/supervisor/attendance/${att.id}`,
      },
      {
        key: 'override',
        label: 'Override',
        icon: Edit3,
        onSelect: () => handleOpenOverride(att.id, internName),
      },
    ];
  };

  const renderTimeBlock = (
    dateString: string | null | undefined,
    method?: string | null,
  ) => {
    if (!dateString) return <span className="text-muted-foreground">-</span>;
    const formatted = formatDateTime(dateString);
    const [datePart, timePart] = formatted.split(', ');
    if (!timePart) return <span>{formatted}</span>;

    return (
      <div className="flex flex-col gap-1">
        <span className="font-semibold text-foreground">{timePart}</span>
        <span className="text-xs text-muted-foreground">{datePart}</span>
        <AttendanceMethodBadge method={method} />
      </div>
    );
  };

  const formatShortTime = (dateString: string | null | undefined) => {
    if (!dateString) return '-';
    return formatDateTime(dateString);
  };

  const hasActiveFilter = Boolean(
    state.searchQuery || state.dateFilterMode !== 'today' || state.customDate,
  );

  const tableDescription = hasActiveFilter
    ? `${state.rows.length} dari ${state.allRowsCount} anak bimbingan ditampilkan`
    : `${state.allRowsCount} anak bimbingan terdaftar`;

  const emptyMessage = hasActiveFilter
    ? 'Tidak ada data peserta bimbingan yang sesuai dengan pencarian atau filter tanggal.'
    : 'Belum ada peserta magang bimbingan yang terdaftar.';

  const emptyAction = hasActiveFilter ? (
    <Button
      variant="outline"
      size="sm"
      onClick={actions.onResetFilters}
      className="mt-2 gap-1.5 text-xs"
    >
      <RotateCcw className="size-3.5" />
      Reset Pencarian & Filter
    </Button>
  ) : undefined;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Absensi Peserta Bimbingan
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Pantau status absensi harian seluruh peserta magang bimbingan Anda, lakukan pencarian
            berdasarkan hari dan tanggal, serta ekspor laporan.
          </p>
        </div>
        {actions.onRefresh && (
          <Button
            variant="outline"
            size="sm"
            onClick={actions.onRefresh}
            disabled={state.isFetching}
            className="shrink-0 min-h-9 pointer-coarse:min-h-11 gap-1.5"
          >
            <RefreshCw className={`size-4 ${state.isFetching ? 'animate-spin' : ''}`} />
            <span>Perbarui</span>
          </Button>
        )}
      </header>

      {/* Filter & Search Toolbar */}
      <div className="grid grid-cols-2 gap-2.5 @wide/main:flex @wide/main:flex-row @wide/main:items-center">
        {/* Search Input */}
        <div className="relative col-span-2 min-w-0 @wide/main:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={state.searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Cari nama anak bimbingan, email, departemen, status…"
            aria-label="Cari absensi peserta bimbingan"
            className="h-9 pointer-coarse:h-11 pl-9 pr-9 text-base md:text-sm"
          />
          {state.isFetching && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          )}
        </div>

        {/* Filter Tanggal / Hari */}
        <Select
          value={state.dateFilterMode}
          onValueChange={(value) => handleDateModeChange(value as DateFilterMode)}
        >
          <SelectTrigger
            aria-label="Pilih rentang hari"
            className={`h-9 pointer-coarse:h-11 w-full @wide/main:w-44 ${
              state.dateFilterMode !== 'custom' && !hasActiveFilter
                ? 'col-span-2 @wide/main:col-span-1'
                : ''
            }`}
          >
            <SelectValue placeholder="Pilih Hari" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Hari Ini</SelectItem>
            <SelectItem value="yesterday">Kemarin</SelectItem>
            <SelectItem value="custom">Pilih Tanggal…</SelectItem>
          </SelectContent>
        </Select>

        {/* Input Tanggal Khusus jika mode custom */}
        {state.dateFilterMode === 'custom' && (
          <Input
            type="date"
            value={state.customDate}
            onChange={(e) => handleCustomDateChange(e.target.value)}
            aria-label="Pilih tanggal absensi"
            className="h-9 pointer-coarse:h-11 w-full text-base md:text-sm @wide/main:w-44"
          />
        )}

        {/* Reset Filter Button */}
        {hasActiveFilter && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            className={`min-h-9 pointer-coarse:min-h-11 w-full justify-center gap-1.5 text-xs @wide/main:w-auto @wide/main:shrink-0 ${
              state.dateFilterMode === 'custom' ? 'col-span-2 @wide/main:col-span-1' : ''
            }`}
          >
            <RotateCcw className="size-3.5" />
            Reset Filter
          </Button>
        )}
      </div>

      {/* Info Banner Tanggal Aktif (hanya saat bukan Hari Ini agar tidak duplikat compactHeader) */}
      {state.activeDate && state.dateFilterMode !== 'today' && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-2 text-xs text-primary">
          <Calendar className="size-4 shrink-0" />
          <span className="min-w-0 break-words">
            Menampilkan absensi untuk tanggal:{' '}
            <strong className="font-semibold">{formatDate(state.activeDate)}</strong>
            {state.dateFilterMode === 'yesterday' && ' (Kemarin)'}
          </span>
        </div>
      )}

      {state.isPending ? (
        <Card className="p-0">
          <TableLoader label="Memuat absensi peserta bimbingan..." />
        </Card>
      ) : state.isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold">Gagal memuat rekap absensi</p>
              <p className="break-words opacity-90">{state.errorMessage}</p>
            </div>
          </div>
          {actions.onRefresh ? (
            <Button type="button" variant="outline" size="sm" onClick={actions.onRefresh}>
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          ) : null}
        </div>
      ) : (
        <ResponsiveDataView
          rows={paginatedRows}
          rowKey={(row) => row.internship.id ?? row.internship.intern?.id ?? 'unknown'}
          tableBreakpoint="wide"
          compactColumns={2}
          ariaLabel="Rekap absensi peserta bimbingan"
          compactHeader={{
            title: `Rekap Absensi: ${state.activeDate ? formatDate(state.activeDate) : 'Hari Ini'}`,
            description: tableDescription,
          }}
          emptyState={{
            icon: Users,
            message: emptyMessage,
            action: emptyAction,
          }}
          pagination={
            totalPages > 1 ? (
              <TablePagination
                page={currentPage}
                totalPages={totalPages}
                description={`Menampilkan ${paginatedRows.length} dari ${state.rows.length} peserta (Halaman ${currentPage} dari ${totalPages})`}
                onPageChange={setPage}
              />
            ) : undefined
          }
          desktop={
            <DataTableCard
              title={`Rekap Absensi: ${state.activeDate ? formatDate(state.activeDate) : 'Hari Ini'}`}
              description={tableDescription}
              columns={[
                { label: 'Peserta Magang' },
                { label: 'Departemen' },
                { label: 'Masuk' },
                { label: 'Pulang' },
                { label: 'Status' },
                { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
              ]}
              isEmpty={state.rows.length === 0}
              emptyIcon={Users}
              emptyMessage={emptyMessage}
              emptyAction={emptyAction}
            >
              {paginatedRows.map((row) => {
                const internName = row.internship.intern?.fullName ?? 'Peserta';
                const att = row.todayAttendance;
                const rowActions = buildRowActions(row);

                return (
                  <tr
                    key={row.internship.id ?? internName}
                    className="border-b transition-colors last:border-0 hover:bg-muted/40"
                  >
                    <td className="px-4 py-4">
                      <div className="flex min-w-0 flex-col">
                        <span className="break-words font-medium text-foreground">
                          {internName}
                        </span>
                        <span className="break-all text-xs text-muted-foreground">
                          {row.internship.intern?.email}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="break-words">{row.internship.department?.name ?? '-'}</span>
                    </td>
                    <td className="px-4 py-4">
                      {renderTimeBlock(att?.checkInAt, att?.checkInMethod)}
                    </td>
                    <td className="px-4 py-4">
                      {renderTimeBlock(att?.checkOutAt, att?.checkOutMethod)}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={att?.attendanceStatus ?? null} />
                    </td>
                    <td className="px-4 py-4 text-right">
                      {rowActions.length > 0 ? <RowActionsMenu items={rowActions} /> : null}
                    </td>
                  </tr>
                );
              })}
            </DataTableCard>
          }
          renderCard={(row) => {
            const internName = row.internship.intern?.fullName ?? 'Peserta';
            const att = row.todayAttendance;

            return (
              <DataCard
                title={internName}
                subtitle={row.internship.intern?.email}
                badge={<StatusBadge status={att?.attendanceStatus ?? null} />}
                fields={[
                  {
                    label: 'Departemen',
                    value: row.internship.department?.name,
                    spanFull: true,
                  },
                  {
                    label: 'Masuk',
                    value: (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{formatShortTime(att?.checkInAt)}</span>
                        <AttendanceMethodBadge method={att?.checkInMethod} />
                      </div>
                    ),
                  },
                  {
                    label: 'Pulang',
                    value: (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{formatShortTime(att?.checkOutAt)}</span>
                        <AttendanceMethodBadge method={att?.checkOutMethod} />
                      </div>
                    ),
                  },
                ]}
                menuItems={buildRowActions(row)}
                menuLabel="Aksi"
              />
            );
          }}
        />
      )}

      {/* Modal Override */}
      <OverrideAttendanceModal
        open={Boolean(selectedAttendanceId)}
        isPending={Boolean(state.isOverridePending)}
        attendanceId={selectedAttendanceId}
        internName={selectedInternName}
        onClose={() => setSelectedAttendanceId(null)}
        onSubmit={actions.onOverrideSubmit}
      />
    </section>
  );
}
