'use client';

import { Badge } from '@/components/atoms/badge';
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
import { ReceptionistDepartmentChart } from '@/components/organisms/dashboard/ReceptionistDepartmentChart';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import { useDebounce } from '@/hooks/useDebounce';
import type { ReceptionistDashboardData } from '@/types/api/dashboard.types';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

export interface ReceptionistDashboardSectionProps {
  data?: ReceptionistDashboardData | null;
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  onRefresh?: () => void;
}

export function ReceptionistDashboardSection({
  data,
  isPending,
  isFetching,
  isError,
  errorMessage,
  onRefresh,
}: ReceptionistDashboardSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(searchQuery, 150);

  const departmentOptions = useMemo(() => {
    const list = data?.departmentAttendance?.map((d) => d.department) ?? [];
    const set = new Set(list);
    for (const item of data?.recentAttendances ?? []) {
      if (item.departmentName) set.add(item.departmentName);
    }
    return Array.from(set).filter(Boolean);
  }, [data?.departmentAttendance, data?.recentAttendances]);

  const filteredAttendances = useMemo(() => {
    let list = data?.recentAttendances ?? [];
    if (departmentFilter && departmentFilter !== 'all') {
      list = list.filter((item) => item.departmentName === departmentFilter);
    }
    if (!debouncedSearch.trim()) return list;
    const queryLower = debouncedSearch.trim().toLowerCase();
    return list.filter(
      (item) =>
        item.internName?.toLowerCase().includes(queryLower) ||
        item.internEmail?.toLowerCase().includes(queryLower) ||
        item.departmentName?.toLowerCase().includes(queryLower) ||
        item.officeName?.toLowerCase().includes(queryLower) ||
        item.checkInStatus?.toLowerCase().includes(queryLower) ||
        item.attendanceStatus?.toLowerCase().includes(queryLower),
    );
  }, [data?.recentAttendances, debouncedSearch, departmentFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAttendances.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedAttendances = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAttendances.slice(start, start + PAGE_SIZE);
  }, [filteredAttendances, safePage]);

  const isInitialLoading = isPending && !data;
  const isSearching = Boolean(isFetching || searchQuery !== debouncedSearch);
  const hasFilter = Boolean(searchQuery.trim() || departmentFilter);

  const handleResetFilter = () => {
    setSearchQuery('');
    setDepartmentFilter('');
    setPage(1);
  };

  const renderCheckInStatusBadge = (status?: string | null) => {
    if (status === 'ON_TIME') {
      return (
        <Badge
          variant="outline"
          className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
        >
          Tepat Waktu
        </Badge>
      );
    }
    if (status === 'LATE') {
      return (
        <Badge
          variant="outline"
          className="border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300"
        >
          Terlambat
        </Badge>
      );
    }
    return <Badge variant="outline">{status ?? '-'}</Badge>;
  };

  const rangeStart = filteredAttendances.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredAttendances.length);
  const emptyTitle = hasFilter
    ? 'Aktivitas tidak ditemukan.'
    : 'Belum ada aktivitas absensi hari ini.';
  const emptyMessage = hasFilter
    ? 'Tidak ada catatan kehadiran yang cocok dengan kata kunci atau departemen yang dipilih.'
    : 'Data kehadiran peserta magang akan tampil di sini.';
  const emptyAction = hasFilter ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleResetFilter}
      className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
    >
      <RotateCcw className="size-3.5" />
      Reset Filter
    </Button>
  ) : undefined;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Dasbor Resepsionis</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Pantau kehadiran harian magang &amp; verifikasi kedatangan di lokasi kantor.
          </p>
        </div>
        {onRefresh && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isFetching}
            className="shrink-0 min-h-9 pointer-coarse:min-h-11 gap-1.5"
          >
            <RefreshCw className={`size-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span className="sm:hidden">Perbarui</span>
            <span className="hidden sm:inline">Perbarui Data</span>
          </Button>
        )}
      </header>

      {/* High-Density Receptionist Triage Counters — hidden while error state without cached data */}
      {isInitialLoading ? (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Card className="h-20 animate-pulse bg-muted/40" />
          <Card className="h-20 animate-pulse bg-muted/40" />
          <Card className="h-20 animate-pulse bg-muted/40" />
        </div>
      ) : isError && !data ? null : (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Card className="flex min-w-0 flex-col justify-between gap-1 sm:gap-1.5 p-2.5 sm:p-3.5 border-border/70 hover:border-border shadow-2xs">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
                <span className="sm:hidden">Aktif</span>
                <span className="hidden sm:inline">Total Magang Aktif</span>
              </span>
              <div className="hidden sm:flex size-6.5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Users className="size-3.5" />
              </div>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <span className="text-lg sm:text-2xl font-bold font-mono tracking-tight text-foreground leading-tight">
                {data?.activeInternsCount ?? 0}
              </span>
              <span className="truncate text-[10px] sm:text-xs text-muted-foreground">Peserta</span>
            </div>
          </Card>

          <Card className="flex min-w-0 flex-col justify-between gap-1 sm:gap-1.5 p-2.5 sm:p-3.5 border-border/70 hover:border-border shadow-2xs">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
                <span className="sm:hidden">Hadir</span>
                <span className="hidden sm:inline">Hadir Hari Ini</span>
              </span>
              <div className="hidden sm:flex size-6.5 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                <UserCheck className="size-3.5" />
              </div>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <span className="text-lg sm:text-2xl font-bold font-mono tracking-tight text-emerald-700 dark:text-emerald-400 leading-tight">
                {data?.presentTodayCount ?? 0}
              </span>
              <Badge
                variant="outline"
                className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-[10px] sm:text-xs px-1 sm:px-1.5 py-0"
              >
                {data && data.activeInternsCount > 0
                  ? `${Math.round((data.presentTodayCount / data.activeInternsCount) * 100)}%`
                  : '0%'}
              </Badge>
            </div>
          </Card>

          <Card className="flex min-w-0 flex-col justify-between gap-1 sm:gap-1.5 p-2.5 sm:p-3.5 border-border/70 hover:border-border shadow-2xs">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
                <span className="sm:hidden">Belum</span>
                <span className="hidden sm:inline">Belum Absen Masuk</span>
              </span>
              <div className="hidden sm:flex size-6.5 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400">
                <Clock className="size-3.5" />
              </div>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <span className="text-lg sm:text-2xl font-bold font-mono tracking-tight text-foreground leading-tight">
                {data?.pendingCheckInCount ?? 0}
              </span>
              <span className="truncate text-[10px] sm:text-xs text-muted-foreground">
                Menunggu
              </span>
            </div>
          </Card>
        </div>
      )}

      {/* Main Content Area — mobile menempatkan feed absensi harian di atas grafik departemen */}
      <div className="flex flex-col gap-4">
        {/* Perbandingan hadir/tidak hadir per departemen */}
        {!isError && data?.departmentAttendance?.length ? (
          <div className="order-2 @3xl/main:order-1">
            <ReceptionistDepartmentChart data={data.departmentAttendance} />
          </div>
        ) : null}

        <div className="order-1 flex flex-col gap-3 sm:gap-4 @3xl/main:order-2">
          {/* Toolbar Pencarian & Filter Departemen */}
          <div className="flex flex-col gap-2.5 @2xl/main:flex-row @2xl/main:items-center">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama magang, email, departemen, atau status..."
                className="pl-9 pr-10 h-9 pointer-coarse:h-11 text-base md:text-sm"
              />
              {isSearching ? (
                <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
              ) : (
                searchQuery && (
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
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <Select
                value={departmentFilter || 'all'}
                onValueChange={(val) => {
                  setDepartmentFilter(val === 'all' ? '' : val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="flex-1 @2xl/main:w-56 @2xl/main:flex-none h-9 pointer-coarse:h-11">
                  <SelectValue placeholder="Semua Departemen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Departemen</SelectItem>
                  {departmentOptions.map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {hasFilter && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilter}
                  className="shrink-0 min-h-9 pointer-coarse:min-h-11 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* Table / Cards */}
          {isInitialLoading ? (
            <Card className="p-0">
              <TableLoader label="Memuat aktivitas absensi..." />
            </Card>
          ) : isError ? (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="font-semibold">Gagal memuat data dashboard resepsionis</p>
                  <p className="break-words opacity-90">{errorMessage}</p>
                </div>
              </div>
              {onRefresh && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRefresh}
                  className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Coba Lagi
                </Button>
              )}
            </div>
          ) : (
            <ResponsiveDataView
              rows={pagedAttendances}
              rowKey={(item) => item.id}
              tableBreakpoint="wide"
              compactHeader={{
                title: `Aktivitas Kehadiran Hari Ini (${filteredAttendances.length})`,
                description: 'Daftar kehadiran peserta magang terbaru',
              }}
              emptyState={{
                icon: CheckCircle2,
                title: emptyTitle,
                message: emptyMessage,
                action: emptyAction,
              }}
              desktop={
                <DataTableCard
                  title={`Aktivitas Kehadiran Hari Ini (${filteredAttendances.length})`}
                  description="Daftar kehadiran peserta magang terbaru"
                  columns={[
                    { label: 'Peserta Magang' },
                    { label: 'Departemen & Kantor' },
                    { label: 'Waktu Masuk' },
                    { label: 'Status Masuk' },
                    { label: 'Status Absensi' },
                  ]}
                  isEmpty={pagedAttendances.length === 0}
                  emptyIcon={CheckCircle2}
                  emptyTitle={emptyTitle}
                  emptyMessage={emptyMessage}
                  emptyAction={emptyAction}
                >
                  {pagedAttendances.map((item) => (
                    <tr key={item.id} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{item.internName}</span>
                          <span className="text-xs text-muted-foreground">{item.internEmail}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1 text-xs">
                          {item.departmentName && (
                            <div className="flex items-center gap-1 text-foreground">
                              <Building2 className="size-3 shrink-0 text-muted-foreground" />
                              <span>{item.departmentName}</span>
                            </div>
                          )}
                          {item.officeName && (
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <MapPin className="size-3 shrink-0" />
                              <span>{item.officeName}</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-sm font-medium text-foreground">
                          {item.checkInAt
                            ? new Date(item.checkInAt).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {renderCheckInStatusBadge(item.checkInStatus)}
                          <AttendanceMethodBadge method={item.checkInMethod} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={item.attendanceStatus} />
                      </td>
                    </tr>
                  ))}
                </DataTableCard>
              }
              renderCard={(item) => (
                <DataCard
                  title={item.internName}
                  subtitle={<span className="break-all">{item.internEmail}</span>}
                  badge={<StatusBadge status={item.attendanceStatus} />}
                  fields={[
                    {
                      label: 'Penempatan',
                      value:
                        [item.departmentName, item.officeName].filter(Boolean).join(' • ') || '-',
                    },
                    {
                      label: 'Waktu Masuk',
                      value: item.checkInAt
                        ? new Date(item.checkInAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-',
                    },
                    {
                      label: 'Status Masuk',
                      value: (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {renderCheckInStatusBadge(item.checkInStatus)}
                          <AttendanceMethodBadge method={item.checkInMethod} />
                        </div>
                      ),
                      spanFull: true,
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
                        <strong className="font-semibold text-foreground">
                          {filteredAttendances.length}
                        </strong>{' '}
                        catatan kehadiran
                      </span>
                    }
                    onPageChange={setPage}
                  />
                ) : undefined
              }
            />
          )}
        </div>
      </div>
    </section>
  );
}
