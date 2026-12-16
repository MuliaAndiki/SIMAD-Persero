'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { InternshipResponse } from '@/types/api/internship.types';
import { formatDate } from '@/utils/string.format';
import {
  AlertCircle,
  Building2,
  Calendar,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

export interface ReceptionistInternsSectionProps {
  interns: InternshipResponse[];
  isPending: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  searchQuery: string;
  departmentFilter: string;
  dateFilterMode: 'all' | 'today' | 'yesterday' | 'custom';
  customDate: string;
  activeDate: string;
  departments: { id: string; name: string; code?: string }[];
  onSearch: (query: string) => void;
  onDepartmentChange: (deptId: string) => void;
  onDateFilterModeChange: (mode: 'all' | 'today' | 'yesterday' | 'custom') => void;
  onCustomDateChange: (date: string) => void;
  onResetFilters: () => void;
  onRefresh?: () => void;
}

export function ReceptionistInternsSection({
  interns,
  isPending,
  isFetching,
  isError,
  errorMessage,
  searchQuery,
  departmentFilter,
  dateFilterMode,
  customDate,
  activeDate,
  departments,
  onSearch,
  onDepartmentChange,
  onDateFilterModeChange,
  onCustomDateChange,
  onResetFilters,
  onRefresh,
}: ReceptionistInternsSectionProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(interns.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedInterns = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return interns.slice(start, start + PAGE_SIZE);
  }, [interns, safePage]);

  const rangeStart = interns.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, interns.length);

  const isInitialLoading = isPending && interns.length === 0;
  const hasActiveFilter = Boolean(
    searchQuery || departmentFilter || dateFilterMode !== 'all' || customDate,
  );

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">Peserta Magang</h1>
            <Badge variant="outline" className="w-fit text-xs">
              {interns.length} Peserta
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Daftar peserta magang, penempatan departemen, dan rekap kehadiran di lokasi kantor.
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
            <span>Perbarui</span>
          </Button>
        )}
      </header>

      {/* Filter & Search Toolbar */}
      <div className="grid grid-cols-2 gap-2.5 @wide/main:flex @wide/main:items-center">
        {/* Search Input */}
        <div className="relative col-span-2 @wide/main:flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => {
              onSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, NIM, email, departemen, 'kemarin', 'hari ini'..."
            className="pl-9 pr-10 h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
          {isFetching ? (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
          ) : (
            searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => {
                  onSearch('');
                  setPage(1);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex size-7 pointer-coarse:size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )
          )}
        </div>

        {/* Filter Departemen */}
        <Select
          value={departmentFilter || 'all'}
          onValueChange={(value) => {
            onDepartmentChange(value === 'all' ? '' : value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full @wide/main:w-52 h-9 pointer-coarse:h-11">
            <SelectValue placeholder="Semua Departemen" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Departemen</SelectItem>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={dept.id}>
                {dept.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Filter Tanggal / Hari */}
        <Select
          value={dateFilterMode}
          onValueChange={(value) => {
            onDateFilterModeChange(value as 'all' | 'today' | 'yesterday' | 'custom');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full @wide/main:w-44 h-9 pointer-coarse:h-11">
            <SelectValue placeholder="Pilih Hari" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Hari</SelectItem>
            <SelectItem value="today">Hari Ini</SelectItem>
            <SelectItem value="yesterday">Kemarin</SelectItem>
            <SelectItem value="custom">Pilih Tanggal...</SelectItem>
          </SelectContent>
        </Select>

        {/* Input Tanggal Khusus jika mode custom */}
        {dateFilterMode === 'custom' && (
          <Input
            type="date"
            value={customDate}
            onChange={(e) => {
              onCustomDateChange(e.target.value);
              setPage(1);
            }}
            className="w-full @wide/main:w-44 h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
        )}

        {/* Reset Filter Button */}
        {hasActiveFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onResetFilters();
              setPage(1);
            }}
            className="text-xs text-muted-foreground hover:text-foreground h-9 pointer-coarse:h-11 justify-start @wide/main:justify-center"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset
          </Button>
        )}
      </div>

      {/* Info Banner Filter Aktif */}
      {activeDate && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-2 text-xs text-primary">
          <Calendar className="size-4 shrink-0" />
          <span>
            Menampilkan data peserta magang untuk tanggal:{' '}
            <strong className="font-semibold">{formatDate(activeDate)}</strong>
            {dateFilterMode === 'yesterday' && ' (Kemarin)'}
            {dateFilterMode === 'today' && ' (Hari Ini)'}
          </span>
        </div>
      )}

      {/* Content */}
      {isInitialLoading ? (
        <div className="grid grid-cols-1 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="h-32 animate-pulse bg-muted/40" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data peserta magang</p>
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
      ) : interns.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-8 text-center text-muted-foreground">
          <Users className="size-8 opacity-40" />
          <p className="text-sm font-medium">
            {hasActiveFilter
              ? 'Tidak ada peserta magang yang cocok dengan filter / pencarian saat ini.'
              : 'Tidak ada peserta magang aktif saat ini.'}
          </p>
          {hasActiveFilter && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onResetFilters();
                setPage(1);
              }}
              className="mt-2 text-xs min-h-9 pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset Semua Filter
            </Button>
          )}
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 @4xl/main:grid-cols-2 gap-4">
            {pagedInterns.map((intern) => {
              const attendance = activeDate
                ? intern.attendances?.find((a) => a.attendanceDate.slice(0, 10) === activeDate)
                : intern.attendances?.[0];

              return (
                <Card key={intern.id} className="gap-3 p-3.5 sm:p-5">
                  <div className="flex flex-col gap-3 @xl/main:flex-row @xl/main:items-start @xl/main:justify-between">
                    {/* Left: Personal Info */}
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <User className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 break-words font-semibold text-foreground">
                          {intern.internProfile?.user?.fullName ?? 'Nama tidak tersedia'}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5 text-xs sm:text-sm text-muted-foreground">
                        <span className="min-w-0 break-all">
                          {intern.internProfile?.user?.email ?? '-'}
                        </span>
                        {intern.internProfile?.studentNumber && (
                          <span>NIM: {intern.internProfile.studentNumber}</span>
                        )}
                        {intern.internProfile?.institution && (
                          <span className="break-words">
                            {intern.internProfile.institution.name}
                            {intern.internProfile.major && ` • ${intern.internProfile.major.name}`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right: Placement Info */}
                    <div className="grid min-w-0 grid-cols-2 gap-2 text-xs sm:text-sm @xl/main:flex @xl/main:max-w-[240px] @xl/main:flex-col">
                      {intern.department && (
                        <div className="flex min-w-0 items-start gap-2">
                          <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          <div className="flex min-w-0 flex-col">
                            <span className="font-medium text-foreground">Departemen</span>
                            <span className="break-words text-muted-foreground">
                              {intern.department.name}
                            </span>
                          </div>
                        </div>
                      )}
                      {intern.officeLocation && (
                        <div className="flex min-w-0 items-start gap-2">
                          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          <div className="flex min-w-0 flex-col">
                            <span className="font-medium text-foreground">Kantor</span>
                            <span className="break-words text-muted-foreground">
                              {intern.officeLocation.name}
                            </span>
                          </div>
                        </div>
                      )}
                      {intern.supervisorAssignments && intern.supervisorAssignments.length > 0 && (
                        <div className="flex min-w-0 items-start gap-2">
                          <User className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          <div className="flex min-w-0 flex-col">
                            <span className="font-medium text-foreground">Mentor</span>
                            <span className="break-words text-muted-foreground">
                              {intern.supervisorAssignments[0].supervisor.fullName}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rekap Kehadiran pada Hari yang Dipilih */}
                  <div className="rounded-lg border bg-muted/30 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Clock className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="font-semibold text-foreground">
                          {activeDate
                            ? `Kehadiran (${formatDate(activeDate)}):`
                            : 'Kehadiran Terkini:'}
                        </span>
                        {attendance ? (
                          <StatusBadge status={attendance.attendanceStatus} />
                        ) : activeDate ? (
                          <Badge variant="secondary" className="text-muted-foreground">
                            Belum / Tidak Absen
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            Belum Ada Data
                          </Badge>
                        )}
                      </div>

                      {attendance && (
                        <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                          {attendance.checkInAt && (
                            <span>
                              Masuk:{' '}
                              <strong className="text-foreground">
                                {new Date(attendance.checkInAt).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </strong>
                            </span>
                          )}
                          {attendance.checkOutAt && (
                            <span>
                              Pulang:{' '}
                              <strong className="text-foreground">
                                {new Date(attendance.checkOutAt).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </strong>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Period Info */}
                  {(intern.actualStartDate || intern.actualEndDate) && (
                    <div className="border-t pt-2.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <Calendar className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="font-medium text-foreground">Periode Magang:</span>
                        {intern.actualStartDate && (
                          <span>{formatDate(intern.actualStartDate)}</span>
                        )}
                        {intern.actualStartDate && intern.actualEndDate && <span>s.d.</span>}
                        {intern.actualEndDate && <span>{formatDate(intern.actualEndDate)}</span>}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm [&>*:first-child]:border-t-0">
              <TablePagination
                page={safePage}
                totalPages={totalPages}
                description={
                  <span>
                    Menampilkan {rangeStart} - {rangeEnd} dari{' '}
                    <strong className="font-semibold text-foreground">{interns.length}</strong>{' '}
                    peserta
                  </span>
                }
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
