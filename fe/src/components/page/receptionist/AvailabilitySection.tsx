'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/atoms/table';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/atoms/tooltip';
import { DataCard } from '@/components/organisms/table/DataCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { InternshipResponse } from '@/types/api/internship.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type {
  QuotaAvailabilityQuery,
  QuotaAvailabilityResult,
  QuotaItem,
} from '@/types/api/quota.types';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';

type InternStatusTab = 'OCCUPYING' | 'HISTORY' | 'ALL';

const SLOT_OCCUPYING_STATUSES = new Set(['ACTIVE', 'PENDING']);
const INTERNS_PAGE_SIZE = 10;

function isSlotOccupyingStatus(status?: string | null): boolean {
  return Boolean(status && SLOT_OCCUPYING_STATUSES.has(status));
}

function overlapsDateRange(
  item: InternshipResponse,
  rangeStart?: string,
  rangeEnd?: string,
): boolean {
  if (!rangeStart || !rangeEnd) return true;
  const itemStart = item.actualStartDate?.slice(0, 10);
  const itemEnd = item.actualEndDate?.slice(0, 10);
  if (!itemStart || !itemEnd) return false;
  return itemStart <= rangeEnd && itemEnd >= rangeStart;
}

export interface AvailabilitySectionProps {
  assignedOffice: OfficeResponse | null;
  assignedOfficeName: string;
  assignedOfficeId: string;
  departments: { id: string; name: string | null; code?: string | null }[];
  officeQuota: QuotaItem | null;
  internships: InternshipResponse[];
  isInternshipsPending?: boolean;
  isInternshipsError?: boolean;
  internshipsErrorMessage?: string;
  availabilityResult: QuotaAvailabilityResult | null;
  availabilityError?: string | null;
  isChecking: boolean;
  onCheckAvailability: (query: QuotaAvailabilityQuery) => void;
  onRefreshInternships?: () => void;
}

function formatDisplayDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function AvailabilitySection({
  assignedOffice,
  assignedOfficeName,
  assignedOfficeId,
  departments,
  officeQuota,
  internships,
  isInternshipsPending = false,
  isInternshipsError = false,
  internshipsErrorMessage,
  availabilityResult,
  availabilityError,
  isChecking,
  onCheckAvailability,
  onRefreshInternships,
}: AvailabilitySectionProps) {
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedDateRange, setAppliedDateRange] = useState<{
    startDate?: string;
    endDate?: string;
  }>({});

  // State filter departemen, tab status & pagination untuk tabel daftar peserta magang
  const [activeDeptForInterns, setActiveDeptForInterns] = useState<string>('ALL');
  const [internStatusTab, setInternStatusTab] = useState<InternStatusTab>('OCCUPYING');
  const [internSearchQuery, setInternSearchQuery] = useState('');
  const [internPage, setInternPage] = useState(1);

  const runCheck = () => {
    if (!assignedOfficeId) return;
    const nextStart = startDate || undefined;
    const nextEnd = endDate || undefined;
    setAppliedDateRange(nextStart && nextEnd ? { startDate: nextStart, endDate: nextEnd } : {});
    setActiveDeptForInterns(selectedDepartmentId);
    setInternPage(1);

    onCheckAvailability({
      officeLocationId: assignedOfficeId,
      departmentId: selectedDepartmentId === 'ALL' ? undefined : selectedDepartmentId,
      startDate: nextStart,
      endDate: nextEnd,
    });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runCheck();
  };

  const handleRowClickDepartment = (deptId: string) => {
    setActiveDeptForInterns(deptId);
    setInternStatusTab('OCCUPYING');
    setInternPage(1);
    const element = document.getElementById('interns-table-section');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleTabChange = (nextTab: InternStatusTab) => {
    setInternStatusTab(nextTab);
    setInternPage(1);
  };

  const handleSearchQueryChange = (value: string) => {
    setInternSearchQuery(value);
    setInternPage(1);
  };

  const officeName = assignedOffice?.name || assignedOfficeName || 'Kantor Unit PLN';
  const officeAddress = assignedOffice?.address || 'Lokasi kantor penempatan tugas resepsionis';
  const totalCapacity = officeQuota?.totalCapacity ?? availabilityResult?.totalCapacity ?? 0;
  const totalOccupied = availabilityResult?.totalOccupied ?? 0;
  const totalAvailable =
    availabilityResult?.totalAvailable ?? Math.max(0, totalCapacity - totalOccupied);

  // Jumlah riwayat selesai per departemen agar baris okupansi 0 tetap informatif
  const historyCountByDept = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of internships) {
      if (isSlotOccupyingStatus(item.status)) continue;
      const deptId = item.department?.id || (item as { departmentId?: string | null }).departmentId;
      if (deptId) {
        map.set(deptId, (map.get(deptId) ?? 0) + 1);
      }
    }
    return map;
  }, [internships]);

  // Daftar peserta per departemen terpilih yang dikelompokkan berdasarkan status slot
  const { occupyingInterns, historyInterns, allDeptInterns } = useMemo(() => {
    const inDept = internships.filter((item) => {
      if (activeDeptForInterns === 'ALL') return true;
      const itemDeptId =
        item.department?.id || (item as { departmentId?: string | null }).departmentId;
      return itemDeptId === activeDeptForInterns;
    });

    const occupying = inDept.filter(
      (item) =>
        isSlotOccupyingStatus(item.status) &&
        overlapsDateRange(item, appliedDateRange.startDate, appliedDateRange.endDate),
    );
    const history = inDept.filter((item) => !isSlotOccupyingStatus(item.status));

    return {
      occupyingInterns: occupying,
      historyInterns: history,
      allDeptInterns: inDept,
    };
  }, [internships, activeDeptForInterns, appliedDateRange]);

  // Filter akhir berdasarkan tab status & kata kunci pencarian
  const filteredInterns = useMemo(() => {
    const base =
      internStatusTab === 'OCCUPYING'
        ? occupyingInterns
        : internStatusTab === 'HISTORY'
          ? historyInterns
          : allDeptInterns;

    if (!internSearchQuery.trim()) return base;

    const query = internSearchQuery.toLowerCase();
    return base.filter((item) => {
      const internName = item.internProfile?.user?.fullName?.toLowerCase() || '';
      const internEmail = item.internProfile?.user?.email?.toLowerCase() || '';
      const studentNumber = item.internProfile?.studentNumber?.toLowerCase() || '';
      const institutionName = item.internProfile?.institution?.name?.toLowerCase() || '';
      const deptName = item.department?.name?.toLowerCase() || '';

      return (
        internName.includes(query) ||
        internEmail.includes(query) ||
        studentNumber.includes(query) ||
        institutionName.includes(query) ||
        deptName.includes(query)
      );
    });
  }, [occupyingInterns, historyInterns, allDeptInterns, internStatusTab, internSearchQuery]);

  const totalInternPages = Math.max(1, Math.ceil(filteredInterns.length / INTERNS_PAGE_SIZE));
  const currentInternPage = Math.min(internPage, totalInternPages);
  const paginatedInterns = useMemo(() => {
    const start = (currentInternPage - 1) * INTERNS_PAGE_SIZE;
    return filteredInterns.slice(start, start + INTERNS_PAGE_SIZE);
  }, [filteredInterns, currentInternPage]);

  const [showMobileChecker, setShowMobileChecker] = useState(false);

  const activeSelectedDeptName =
    activeDeptForInterns === 'ALL'
      ? 'Semua Bidang di Kantor Ini'
      : departments.find((d) => d.id === activeDeptForInterns)?.name || 'Bidang Terpilih';

  const deptRows = availabilityResult?.departments ?? [];

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Header with Assigned Office Info */}
      <div className="flex items-start justify-between gap-2 sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="mt-0.5 flex items-center gap-2 text-lg font-bold text-foreground sm:text-2xl">
            <Building2 className="size-5 shrink-0 text-primary sm:size-6" />
            <span className="min-w-0 break-words">{officeName}</span>
          </h1>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground sm:text-sm">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 break-words">{officeAddress}</span>
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            runCheck();
            onRefreshInternships?.();
          }}
          disabled={isChecking || !assignedOfficeId}
          className="shrink-0 min-h-9 pointer-coarse:min-h-11 gap-1.5"
        >
          <RefreshCw className={`size-3.5 ${isChecking ? 'animate-spin' : ''}`} />
          <span className="sm:hidden">Segarkan</span>
          <span className="hidden sm:inline">Segarkan Data</span>
        </Button>
      </div>

      {/* High-Density Summary KPI Cards for Assigned Office */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Kuota</span>
              <span className="hidden sm:inline">Total Kuota Unit</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Users className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-foreground leading-tight">
                {totalCapacity}
              </span>
              <span className="hidden sm:inline text-xs text-muted-foreground">Slot Alokasi</span>
            </div>
            <span className="truncate text-[10px] sm:text-xs text-muted-foreground">
              <span className="sm:hidden">Slot</span>
              <span className="hidden sm:inline">Kapasitas Maksimal</span>
            </span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Terisi</span>
              <span className="hidden sm:inline">Peserta Magang Aktif</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-foreground leading-tight">
                {totalOccupied}
              </span>
              <span className="hidden sm:inline text-xs text-muted-foreground">
                / {totalCapacity} Terisi
              </span>
            </div>
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-100 px-1 sm:px-1.5 py-0 text-[10px] text-amber-900 dark:bg-amber-950 dark:text-amber-200"
            >
              {totalCapacity > 0 ? `${Math.round((totalOccupied / totalCapacity) * 100)}%` : '0%'}
            </Badge>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Sisa</span>
              <span className="hidden sm:inline">Sisa Slot Tersedia</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 leading-tight">
                {totalAvailable}
              </span>
              <span className="hidden sm:inline text-xs text-muted-foreground">Slot Siap Isi</span>
            </div>
            <Badge
              variant="outline"
              className="border-emerald-600/30 bg-emerald-500/10 px-1 sm:px-1.5 py-0 text-[10px] text-emerald-800 dark:text-emerald-300"
            >
              {totalAvailable > 0 ? 'Tersedia' : 'Penuh'}
            </Badge>
          </div>
        </Card>
      </div>

      {/* Filter Checker Card (Locked to Assigned Office) */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
              <Search className="size-4 shrink-0 text-primary" />
              <span>Cek Ketersediaan Slot</span>
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs sm:text-sm">
              Pilih bidang dan estimasi tanggal magang untuk mengecek kuota tersedia.
            </CardDescription>
          </div>
          {availabilityResult && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={showMobileChecker}
              onClick={() => setShowMobileChecker((prev) => !prev)}
              className="min-h-9 shrink-0 gap-1 text-xs pointer-coarse:min-h-11 @xl/main:hidden"
            >
              <span>{showMobileChecker ? 'Tutup Filter' : 'Ubah Filter'}</span>
              <ChevronDown
                className={`size-3.5 transition-transform ${showMobileChecker ? 'rotate-180' : ''}`}
              />
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSearch}
            className={`${!availabilityResult || showMobileChecker ? 'grid' : 'hidden'} grid-cols-2 gap-3 @xl/main:grid @wide/main:grid-cols-[1.1fr_1.2fr_1fr_1fr_auto] @wide/main:items-end`}
          >
            {/* Locked Office Field (sembunyikan di mobile karena sudah ada di <h1>) */}
            <div className="hidden min-w-0 gap-1.5 @wide/main:grid">
              <Label className="flex items-center justify-between text-xs font-medium">
                <span>Unit Kantor Anda</span>
                <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                  <Lock className="size-2.5" /> Terkunci
                </span>
              </Label>
              <div className="flex h-9 pointer-coarse:h-11 items-center gap-2 rounded-md border bg-muted/40 px-3 text-xs font-medium text-foreground cursor-not-allowed">
                <Building2 className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">{officeName}</span>
              </div>
            </div>

            {/* Department Selection within this office */}
            <div className="col-span-2 grid min-w-0 gap-1.5 @wide/main:col-span-1">
              <Label htmlFor="avail-dept-select" className="text-xs font-medium">
                Departemen / Bidang
              </Label>
              <Select value={selectedDepartmentId} onValueChange={setSelectedDepartmentId}>
                <SelectTrigger id="avail-dept-select" className="w-full h-9 pointer-coarse:h-11">
                  <SelectValue placeholder="Semua Departemen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Departemen di Kantor Ini</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name} {dept.code ? `(${dept.code})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Target Start Date */}
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor="avail-start-date" className="text-xs font-medium">
                Target Mulai
              </Label>
              <Input
                id="avail-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 pointer-coarse:h-11 text-base md:text-sm"
              />
            </div>

            {/* Target End Date */}
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor="avail-end-date" className="text-xs font-medium">
                Target Selesai
              </Label>
              <Input
                id="avail-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 pointer-coarse:h-11 text-base md:text-sm"
              />
            </div>

            <Button
              type="submit"
              disabled={isChecking || !assignedOfficeId}
              className="col-span-2 w-full min-h-10 pointer-coarse:min-h-11 gap-2 @wide/main:col-span-1 @wide/main:w-auto"
            >
              {isChecking ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Memeriksa...
                </>
              ) : (
                <>
                  <Search className="size-4" />
                  Periksa Slot Unit
                </>
              )}
            </Button>
          </form>

          {availabilityError ? (
            <div className="mt-5 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold">Gagal memeriksa ketersediaan slot</p>
                  <p className="break-words text-xs opacity-90">{availabilityError}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={runCheck}
                disabled={isChecking || !assignedOfficeId}
                className="gap-1.5"
              >
                <RotateCcw className="size-3.5" />
                Coba Lagi
              </Button>
            </div>
          ) : null}

          {/* Availability Result Banner & Breakdown */}
          {availabilityResult && (
            <div
              className={`flex flex-col gap-4 ${showMobileChecker ? 'mt-4 border-t pt-4' : '@xl/main:mt-5 @xl/main:border-t @xl/main:pt-5'}`}
            >
              <div
                className={`flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center ${
                  availabilityResult.isAvailable
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-950 dark:text-rose-100'
                }`}
              >
                <div className="flex min-w-0 items-start gap-3 sm:items-center">
                  {availabilityResult.isAvailable ? (
                    <CheckCircle2 className="size-7 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="size-7 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <div className="min-w-0">
                    <h4 className="text-base font-bold">
                      {availabilityResult.isAvailable
                        ? 'Slot Magang di Unit Tersedia'
                        : 'Slot Magang di Unit Sedang Penuh'}
                    </h4>
                    <p className="mt-0.5 break-words text-xs opacity-90">
                      Total Kuota Unit: <strong>{availabilityResult.totalCapacity}</strong> • Sedang
                      Aktif: <strong>{availabilityResult.totalOccupied}</strong> • Sisa Tersedia:{' '}
                      <strong>{availabilityResult.totalAvailable}</strong> slot
                      {startDate && endDate && (
                        <span>
                          {' '}
                          (Periode: {startDate} s/d {endDate})
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={availabilityResult.isAvailable ? 'default' : 'destructive'}
                  className="shrink-0 self-start px-3 py-1 text-sm sm:self-auto"
                >
                  {availabilityResult.totalAvailable} Slot Tersedia
                </Badge>
              </div>

              {/* Department Breakdown Presenter */}
              {deptRows.length > 0 ? (
                <ResponsiveDataView
                  rows={deptRows}
                  rowKey={(dept) => dept.departmentId}
                  tableBreakpoint="wide"
                  compactColumns={2}
                  ariaLabel="Rincian alokasi dan okupansi per bidang"
                  compactHeader={{
                    title: `Rincian Alokasi & Okupansi (${officeName})`,
                    description: 'Pilih bidang untuk menyaring daftar peserta di bawah.',
                  }}
                  desktop={
                    <div className="overflow-x-auto rounded-xl border">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <span>Rincian Alokasi & Okupansi per Bidang ({officeName})</span>
                        <span className="text-[11px] font-normal normal-case text-muted-foreground">
                          Klik baris departemen untuk melihat daftar peserta magangnya
                        </span>
                      </div>
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/20">
                            <TableHead className="px-4 text-xs">Departemen / Bidang</TableHead>
                            <TableHead className="px-4 text-center text-xs">
                              Kapasitas Kuota
                            </TableHead>
                            <TableHead className="px-4 text-center text-xs">
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className="inline-flex cursor-help items-center justify-center gap-1">
                                      Peserta Sedang Aktif
                                      <Info className="size-3 text-muted-foreground" />
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-left">
                                    <p className="text-xs">
                                      Hanya menghitung peserta berstatus <strong>Aktif</strong>{' '}
                                      &amp; <strong>Menunggu</strong>. Peserta berstatus{' '}
                                      <strong>Selesai</strong> otomatis membebaskan slot kuota.
                                    </p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </TableHead>
                            <TableHead className="px-4 text-center text-xs">
                              Sisa Slot Tersedia
                            </TableHead>
                            <TableHead className="px-4 text-center text-xs">Status</TableHead>
                            <TableHead className="px-4 text-center text-xs">Aksi</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {deptRows.map((dept) => {
                            const isSelected = activeDeptForInterns === dept.departmentId;

                            return (
                              <TableRow
                                key={dept.departmentId}
                                onClick={() => handleRowClickDepartment(dept.departmentId)}
                                className={`cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-primary/10 font-medium hover:bg-primary/15'
                                    : 'hover:bg-muted/30'
                                }`}
                              >
                                <TableCell className="px-4 text-sm font-medium">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="break-words font-semibold text-foreground">
                                      {dept.departmentName}
                                    </span>
                                    {dept.departmentCode && (
                                      <Badge
                                        variant="outline"
                                        className="py-0 font-mono text-[10px]"
                                      >
                                        {dept.departmentCode}
                                      </Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="px-4 text-center font-mono font-medium">
                                  {dept.allocatedCapacity} Slot
                                </TableCell>
                                <TableCell className="px-4 text-center font-mono text-muted-foreground">
                                  <div className="flex flex-col items-center">
                                    <span>{dept.occupied} Peserta</span>
                                    {(historyCountByDept.get(dept.departmentId) ?? 0) > 0 && (
                                      <span className="font-sans text-[10px] text-muted-foreground/80">
                                        +{historyCountByDept.get(dept.departmentId)} riwayat selesai
                                      </span>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="px-4 text-center font-mono font-bold">
                                  <span
                                    className={
                                      dept.available > 0
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-muted-foreground'
                                    }
                                  >
                                    {dept.available} Slot
                                  </span>
                                </TableCell>
                                <TableCell className="px-4 text-center">
                                  <StatusBadge status={dept.available > 0 ? 'TERSEDIA' : 'PENUH'} />
                                </TableCell>
                                <TableCell className="px-4 text-center">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRowClickDepartment(dept.departmentId);
                                    }}
                                    className="gap-1 text-xs text-primary"
                                  >
                                    Lihat Peserta ({dept.occupied})
                                    <ChevronRight className="size-3" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  }
                  renderCard={(dept) => {
                    const historyCount = historyCountByDept.get(dept.departmentId) ?? 0;
                    const isSelected = activeDeptForInterns === dept.departmentId;

                    return (
                      <DataCard
                        className={isSelected ? 'border-primary/50 bg-primary/[0.03]' : undefined}
                        title={dept.departmentName}
                        subtitle={dept.departmentCode ? `Kode: ${dept.departmentCode}` : undefined}
                        badge={<StatusBadge status={dept.available > 0 ? 'TERSEDIA' : 'PENUH'} />}
                        fields={[
                          {
                            label: 'Kapasitas Kuota',
                            value: `${dept.allocatedCapacity} Slot`,
                          },
                          {
                            label: 'Peserta Aktif',
                            value:
                              historyCount > 0
                                ? `${dept.occupied} (+${historyCount} selesai)`
                                : `${dept.occupied} Peserta`,
                          },
                          {
                            label: 'Sisa Slot Tersedia',
                            value: `${dept.available} Slot`,
                          },
                        ]}
                        primaryAction={
                          <Button
                            type="button"
                            variant={isSelected ? 'default' : 'outline'}
                            size="sm"
                            className="min-h-11 w-full gap-1.5 sm:w-auto"
                            onClick={() => handleRowClickDepartment(dept.departmentId)}
                          >
                            Lihat Peserta ({dept.occupied})
                            <ChevronRight className="size-3.5" />
                          </Button>
                        }
                      />
                    );
                  }}
                />
              ) : (
                <div className="rounded-lg border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                  Belum ada pembagian alokasi departemen yang dikonfigurasikan pada kuota kantor
                  ini.
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Interactive Interns Information Table */}
      <div id="interns-table-section" className="space-y-4">
        <Card className="border-0 bg-transparent py-0 shadow-none @wide/main:border @wide/main:bg-card @wide/main:py-6 @wide/main:shadow-sm">
          <CardHeader className="px-0 @wide/main:px-6">
            <div className="flex flex-col justify-between gap-3 @wide/main:flex-row @wide/main:items-center">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-base">
                  <GraduationCap className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 break-words">
                    Informasi Peserta Magang di {officeName}
                  </span>
                </CardTitle>
                <CardDescription className="mt-1 break-words">
                  Filter aktif:{' '}
                  <strong className="text-foreground">{activeSelectedDeptName}</strong> (
                  {filteredInterns.length} peserta ditampilkan)
                  {appliedDateRange.startDate && appliedDateRange.endDate && (
                    <span>
                      {' '}
                      • Periode: {appliedDateRange.startDate} s/d {appliedDateRange.endDate}
                    </span>
                  )}
                </CardDescription>
              </div>

              {/* Tab Filter Status (1 baris horizontal scrollable di mobile) */}
              <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none @wide/main:flex-wrap">
                <Button
                  type="button"
                  size="sm"
                  variant={internStatusTab === 'OCCUPYING' ? 'default' : 'outline'}
                  onClick={() => handleTabChange('OCCUPYING')}
                  className="min-h-9 shrink-0 gap-1.5 px-2.5 text-xs pointer-coarse:min-h-11 sm:px-3"
                >
                  <span className="sm:hidden">Aktif</span>
                  <span className="hidden sm:inline">Aktif &amp; Terjadwal</span>
                  <Badge
                    variant={internStatusTab === 'OCCUPYING' ? 'secondary' : 'outline'}
                    className="px-1.5 py-0 font-mono text-[10px]"
                  >
                    {occupyingInterns.length}
                  </Badge>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={internStatusTab === 'HISTORY' ? 'default' : 'outline'}
                  onClick={() => handleTabChange('HISTORY')}
                  className="min-h-9 shrink-0 gap-1.5 px-2.5 text-xs pointer-coarse:min-h-11 sm:px-3"
                >
                  <span className="sm:hidden">Riwayat</span>
                  <span className="hidden sm:inline">Selesai / Riwayat</span>
                  <Badge
                    variant={internStatusTab === 'HISTORY' ? 'secondary' : 'outline'}
                    className="px-1.5 py-0 font-mono text-[10px]"
                  >
                    {historyInterns.length}
                  </Badge>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={internStatusTab === 'ALL' ? 'default' : 'outline'}
                  onClick={() => handleTabChange('ALL')}
                  className="min-h-9 shrink-0 gap-1.5 px-2.5 text-xs pointer-coarse:min-h-11 sm:px-3"
                >
                  <span>Semua</span>
                  <Badge
                    variant={internStatusTab === 'ALL' ? 'secondary' : 'outline'}
                    className="px-1.5 py-0 font-mono text-[10px]"
                  >
                    {allDeptInterns.length}
                  </Badge>
                </Button>
              </div>
            </div>

            {/* Quick search input */}
            <div className="pt-2">
              <div className="relative max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari nama peserta, NIM, instansi..."
                  aria-label="Cari peserta magang di kantor"
                  value={internSearchQuery}
                  onChange={(e) => handleSearchQueryChange(e.target.value)}
                  className="h-9 pointer-coarse:h-11 pl-9 text-base md:text-sm"
                />
              </div>
            </div>
          </CardHeader>

          <CardContent className="px-0 @wide/main:px-6">
            {isInternshipsPending ? (
              <TableLoader label="Memuat data peserta magang di unit ini..." />
            ) : isInternshipsError ? (
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold">Gagal memuat daftar peserta magang</p>
                    <p className="break-words text-xs opacity-90">
                      {internshipsErrorMessage ||
                        'Terjadi kesalahan saat mengambil data peserta di unit ini.'}
                    </p>
                  </div>
                </div>
                {onRefreshInternships ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRefreshInternships}
                    className="gap-1.5"
                  >
                    <RotateCcw className="size-3.5" />
                    Coba Lagi
                  </Button>
                ) : null}
              </div>
            ) : (
              <ResponsiveDataView
                rows={paginatedInterns}
                rowKey={(item) => item.id}
                tableBreakpoint="wide"
                compactColumns={2}
                ariaLabel="Daftar peserta magang pada unit"
                emptyState={{
                  icon: Users,
                  title:
                    internStatusTab === 'OCCUPYING'
                      ? 'Tidak Ada Peserta Aktif / Terjadwal'
                      : internStatusTab === 'HISTORY'
                        ? 'Belum Ada Riwayat Peserta Selesai'
                        : 'Tidak Ada Data Peserta Magang',
                  message: internSearchQuery
                    ? `Tidak ditemukan peserta magang yang cocok dengan kata kunci "${internSearchQuery}".`
                    : internStatusTab === 'OCCUPYING' && historyInterns.length > 0
                      ? `Tidak ada peserta yang sedang mengisi slot kuota pada ${activeSelectedDeptName}. Terdapat ${historyInterns.length} peserta berstatus selesai yang sudah membebaskan slot.`
                      : `Belum ada peserta magang yang terdaftar pada ${activeSelectedDeptName} di unit ini.`,
                  action: (
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                      {internStatusTab === 'OCCUPYING' && historyInterns.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleTabChange('HISTORY')}
                          className="text-xs"
                        >
                          Lihat Riwayat Selesai ({historyInterns.length})
                        </Button>
                      )}
                      {activeDeptForInterns !== 'ALL' && (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => {
                            setActiveDeptForInterns('ALL');
                            setInternPage(1);
                          }}
                          className="text-xs text-primary"
                        >
                          Tampilkan Semua Bidang
                        </Button>
                      )}
                    </div>
                  ),
                }}
                pagination={
                  totalInternPages > 1 ? (
                    <TablePagination
                      page={currentInternPage}
                      totalPages={totalInternPages}
                      description={`Menampilkan ${paginatedInterns.length} dari ${filteredInterns.length} peserta (Halaman ${currentInternPage} dari ${totalInternPages})`}
                      onPageChange={setInternPage}
                    />
                  ) : undefined
                }
                desktop={
                  filteredInterns.length === 0 ? (
                    <div className="rounded-lg border border-dashed bg-muted/10 p-6">
                      <TableEmptyState
                        icon={Users}
                        title={
                          internStatusTab === 'OCCUPYING'
                            ? 'Tidak Ada Peserta Aktif / Terjadwal'
                            : internStatusTab === 'HISTORY'
                              ? 'Belum Ada Riwayat Peserta Selesai'
                              : 'Tidak Ada Data Peserta Magang'
                        }
                        message={
                          internSearchQuery
                            ? `Tidak ditemukan peserta magang yang cocok dengan kata kunci "${internSearchQuery}".`
                            : internStatusTab === 'OCCUPYING' && historyInterns.length > 0
                              ? `Tidak ada peserta yang sedang mengisi slot kuota pada ${activeSelectedDeptName}. Terdapat ${historyInterns.length} peserta berstatus selesai yang sudah membebaskan slot.`
                              : `Belum ada peserta magang yang terdaftar pada ${activeSelectedDeptName} di unit ini.`
                        }
                        action={
                          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                            {internStatusTab === 'OCCUPYING' && historyInterns.length > 0 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleTabChange('HISTORY')}
                                className="text-xs"
                              >
                                Lihat Riwayat Selesai ({historyInterns.length})
                              </Button>
                            )}
                            {activeDeptForInterns !== 'ALL' && (
                              <Button
                                type="button"
                                variant="link"
                                size="sm"
                                onClick={() => {
                                  setActiveDeptForInterns('ALL');
                                  setInternPage(1);
                                }}
                                className="text-xs text-primary"
                              >
                                Tampilkan Semua Bidang
                              </Button>
                            )}
                          </div>
                        }
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/40">
                            <TableHead className="w-12 px-4 text-center text-xs">No</TableHead>
                            <TableHead className="px-4 text-xs">Nama Peserta Magang</TableHead>
                            <TableHead className="px-4 text-xs">Asal Instansi / Kampus</TableHead>
                            <TableHead className="px-4 text-xs">Departemen / Bidang</TableHead>
                            <TableHead className="px-4 text-center text-xs">
                              Periode Magang
                            </TableHead>
                            <TableHead className="px-4 text-center text-xs">Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedInterns.map((intern, index) => {
                            const userProfile = intern.internProfile?.user;
                            const institution = intern.internProfile?.institution;
                            const rowNum = (currentInternPage - 1) * INTERNS_PAGE_SIZE + index + 1;

                            return (
                              <TableRow key={intern.id} className="hover:bg-muted/30">
                                <TableCell className="px-4 text-center font-mono text-xs text-muted-foreground">
                                  {rowNum}
                                </TableCell>
                                <TableCell className="px-4">
                                  <div className="flex min-w-0 flex-col">
                                    <span className="break-words text-sm font-semibold text-foreground">
                                      {userProfile?.fullName || 'Peserta Magang'}
                                    </span>
                                    <span className="break-all font-mono text-xs text-muted-foreground">
                                      {intern.internProfile?.studentNumber
                                        ? `NIM/NISN: ${intern.internProfile.studentNumber}`
                                        : userProfile?.email || '-'}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="px-4">
                                  <div className="flex items-center gap-1.5 text-xs text-foreground">
                                    <GraduationCap className="size-3.5 shrink-0 text-primary" />
                                    <span className="break-words">
                                      {institution?.name || institution?.shortName || '-'}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="px-4">
                                  <Badge
                                    variant="outline"
                                    className="bg-muted/30 text-xs font-medium"
                                  >
                                    {intern.department?.name || 'Departemen'}
                                  </Badge>
                                </TableCell>
                                <TableCell className="px-4 text-center font-mono text-xs whitespace-nowrap">
                                  <div className="flex flex-col items-center">
                                    <span className="font-medium text-foreground">
                                      {formatDisplayDate(intern.actualStartDate)}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                      s/d {formatDisplayDate(intern.actualEndDate)}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="px-4 text-center">
                                  <StatusBadge status={intern.status} />
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )
                }
                renderCard={(intern) => {
                  const userProfile = intern.internProfile?.user;
                  const institution = intern.internProfile?.institution;

                  return (
                    <DataCard
                      title={userProfile?.fullName || 'Peserta Magang'}
                      subtitle={
                        intern.internProfile?.studentNumber
                          ? `NIM/NISN: ${intern.internProfile.studentNumber}`
                          : userProfile?.email
                      }
                      badge={<StatusBadge status={intern.status} />}
                      fields={[
                        {
                          label: 'Instansi',
                          value: institution?.name || institution?.shortName,
                        },
                        {
                          label: 'Departemen / Bidang',
                          value: intern.department?.name,
                        },
                        {
                          label: 'Periode Magang',
                          value: `${formatDisplayDate(intern.actualStartDate)} s/d ${formatDisplayDate(intern.actualEndDate)}`,
                          spanFull: true,
                        },
                      ]}
                    />
                  );
                }}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
