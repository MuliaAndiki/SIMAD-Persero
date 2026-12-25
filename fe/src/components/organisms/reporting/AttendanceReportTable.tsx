'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/atoms/command';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/atoms/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import {
  AttendanceMethodBadge,
  AttendanceMethodPair,
} from '@/components/organisms/attendance/AttendanceMethodBadge';
import { FilteredExcelExportDialog } from '@/components/organisms/reporting/FilteredExcelExportDialog';
import { ReportError } from '@/components/organisms/reporting/ReportError';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import Api from '@/services/props.service';
import type { InternshipResponse } from '@/types/api/internship.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { AttendanceReportRow } from '@/types/api/reporting.types';
import { cn } from '@/utils/classname';
import { formatDate } from '@/utils/string.format';
import {
  Briefcase,
  Building2,
  Calendar,
  Check,
  ChevronsUpDown,
  Clock,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  RotateCcw,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

const MONTH_OPTIONS = [
  { value: '1', label: 'Januari' },
  { value: '2', label: 'Februari' },
  { value: '3', label: 'Maret' },
  { value: '4', label: 'April' },
  { value: '5', label: 'Mei' },
  { value: '6', label: 'Juni' },
  { value: '7', label: 'Juli' },
  { value: '8', label: 'Agustus' },
  { value: '9', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [CURRENT_YEAR - 2, CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1];

const STATUS_TAGS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'PRESENT', label: 'Hadir' },
  { value: 'LATE', label: 'Terlambat' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'PENDING_REVIEW', label: 'Menunggu Review' },
  { value: 'INVALID', label: 'Tidak Valid' },
  { value: 'ABSENT', label: 'Alpha' },
];

export interface AttendanceReportTableProps {
  rows: AttendanceReportRow[];
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  offices: OfficeResponse[];
  allInternships: InternshipResponse[];
  selectedOfficeId: string;
  selectedDepartmentId: string;
  selectedInternshipId: string;
  selectedMonth?: number;
  selectedYear?: number;
  page?: number;
  totalPages?: number;
  totalItems?: number;
  limit?: number;
  onPageChange?: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  onSelectOffice: (id: string) => void;
  onSelectDepartment: (id: string) => void;
  onSelectInternship: (id: string) => void;
  onSelectMonth: (month?: number) => void;
  onSelectYear: (year?: number) => void;
  onResetFilter: () => void;
  onQueryAll?: () => void;
}

export function AttendanceReportTable({
  rows,
  isPending,
  isError,
  errorMessage,
  onRetry,
  offices,
  allInternships,
  selectedOfficeId,
  selectedDepartmentId,
  selectedInternshipId,
  selectedMonth,
  selectedYear,
  page = 1,
  totalPages = 1,
  totalItems,
  limit = 10,
  onPageChange,
  onSelectOffice,
  onSelectDepartment,
  onSelectInternship,
  onSelectMonth,
  onSelectYear,
  onResetFilter,
  onQueryAll,
}: AttendanceReportTableProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportStatus, setExportStatus] = useState<string>('ALL');
  const [searchTableQuery, setSearchTableQuery] = useState('');
  const [internPopoverOpen, setInternPopoverOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false);

  // Departemen yang tersedia di kantor yang dipilih
  const availableDepartments = useMemo(() => {
    if (!selectedOfficeId) return [];
    const office = offices.find((o) => o.id === selectedOfficeId);
    return office?.departments ?? [];
  }, [offices, selectedOfficeId]);

  // Peserta magang yang berada di kantor & departemen yang dipilih (atau semua bila belum difilter)
  const availableInternships = useMemo(() => {
    return allInternships.filter((internship) => {
      const matchOffice = selectedOfficeId
        ? internship.officeLocation?.id === selectedOfficeId
        : true;
      const matchDept = selectedDepartmentId
        ? internship.department?.id === selectedDepartmentId
        : true;
      return matchOffice && matchDept;
    });
  }, [allInternships, selectedOfficeId, selectedDepartmentId]);

  // Detail intern yang sedang dipilih
  const selectedInternship = useMemo(() => {
    if (!selectedInternshipId) return null;
    return allInternships.find((i) => i.id === selectedInternshipId) ?? null;
  }, [allInternships, selectedInternshipId]);

  const selectedOffice = useMemo(() => {
    return offices.find((o) => o.id === selectedOfficeId) ?? null;
  }, [offices, selectedOfficeId]);

  const selectedDept = useMemo(() => {
    return availableDepartments.find((d) => d.id === selectedDepartmentId) ?? null;
  }, [availableDepartments, selectedDepartmentId]);

  // Filter baris data lokal (status dan pencarian teks)
  const filteredRows = useMemo(() => {
    let result = rows;
    if (statusFilter !== 'ALL') {
      result = result.filter((r) => r.status?.toUpperCase() === statusFilter);
    }
    if (searchTableQuery.trim()) {
      const q = searchTableQuery.toLowerCase();
      result = result.filter((r) => {
        const intern = r.intern?.toLowerCase() ?? '';
        const email = r.email?.toLowerCase() ?? '';
        const nim = r.studentNumber?.toLowerCase() ?? '';
        const dept = r.department?.toLowerCase() ?? '';
        const office = r.office?.toLowerCase() ?? '';
        const inst = r.institution?.toLowerCase() ?? '';
        return (
          intern.includes(q) ||
          email.includes(q) ||
          nim.includes(q) ||
          dept.includes(q) ||
          office.includes(q) ||
          inst.includes(q)
        );
      });
    }
    return result;
  }, [rows, statusFilter, searchTableQuery]);

  const isAllActive =
    !selectedOfficeId &&
    !selectedDepartmentId &&
    !selectedInternshipId &&
    !selectedMonth &&
    !selectedYear;

  const handleQueryAllClick = () => {
    setSearchTableQuery('');
    setStatusFilter('ALL');
    if (onQueryAll) {
      onQueryAll();
    } else {
      onResetFilter();
    }
  };

  const handleOpenExportDialog = () => {
    setExportStatus(statusFilter);
    setExportDialogOpen(true);
  };

  const handleConfirmExport = async () => {
    try {
      setIsExporting(true);
      await Api.Attendance.DownloadExcel({
        internshipId: selectedInternshipId || undefined,
        departmentId: selectedDepartmentId || undefined,
        officeLocationId: selectedOfficeId || undefined,
        month: selectedMonth,
        year: selectedYear,
        status: exportStatus !== 'ALL' ? exportStatus : undefined,
        search: searchTableQuery.trim() || undefined,
      });
      toast.success('File Excel laporan absensi berhasil diunduh.');
      setExportDialogOpen(false);
    } catch (error) {
      console.error('Gagal mengekspor data absensi:', error);
      toast.error('Gagal mengekspor data absensi ke Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const totalPresent = filteredRows.filter((r) => r.status === 'PRESENT').length;
  const totalLate = filteredRows.filter((r) => r.status === 'LATE').length;
  const totalWorkMinutes = filteredRows.reduce((acc, r) => acc + (r.totalWorkMinutes || 0), 0);

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {/* ─── Filter Section dengan Tag & Pencarian ─── */}
      <Card className="gap-3 border py-3 sm:gap-4 sm:py-4 shadow-xs">
        <CardHeader className="px-3 sm:px-6 pb-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm sm:text-base font-semibold">
                  Filter Laporan Absensi
                </CardTitle>
                <Badge variant={isAllActive ? 'default' : 'secondary'} className="text-[11px]">
                  {isAllActive ? 'Semua Data' : 'Terfilter'}
                </Badge>
              </div>
              <CardDescription className="hidden text-xs sm:block">
                Gunakan tombol &ldquo;Semua Data&rdquo; untuk memuat seluruh riwayat absensi atau
                filter berdasarkan kantor, departemen, dan peserta.
              </CardDescription>
            </div>

            {/* Aksi Cepat: Query All & Reset */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={isAllActive ? 'default' : 'outline'}
                size="sm"
                onClick={handleQueryAllClick}
                className="min-h-8 pointer-coarse:min-h-11 gap-1.5 text-xs"
              >
                <Users className="size-3.5" />
                Semua Data
              </Button>

              <Button
                variant={showAdvancedFilter ? 'secondary' : 'outline'}
                size="sm"
                aria-expanded={showAdvancedFilter}
                onClick={() => setShowAdvancedFilter(!showAdvancedFilter)}
                className="min-h-8 pointer-coarse:min-h-11 gap-1.5 text-xs sm:hidden"
              >
                <Filter className="size-3.5" />
                {showAdvancedFilter ? 'Tutup Filter' : 'Filter Lanjutan'}
              </Button>

              {!isAllActive && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleQueryAllClick}
                  className="min-h-8 pointer-coarse:min-h-11 gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-3" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* ─── Tag Filter Status & Quick Tags (1 baris scrollable di mobile) ─── */}
          <div className="mt-2.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t pt-2.5 pb-0.5 scrollbar-none sm:flex-wrap">
            <span className="mr-1 hidden shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground sm:flex">
              Status Tag:
            </span>
            {STATUS_TAGS.map((tag) => {
              const isActive = statusFilter === tag.value;
              return (
                <button
                  type="button"
                  key={tag.value}
                  onClick={() => setStatusFilter(tag.value)}
                  className={`min-h-8 shrink-0 pointer-coarse:min-h-11 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {tag.label}
                  {tag.value === 'ALL' && rows.length > 0 && ` (${rows.length})`}
                  {tag.value === 'PRESENT' && totalPresent > 0 && ` (${totalPresent})`}
                  {tag.value === 'LATE' && totalLate > 0 && ` (${totalLate})`}
                </button>
              );
            })}
          </div>

          {/* ─── Tag Filter Aktif (Dismissible Badges) ─── */}
          {!isAllActive && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">Filter aktif:</span>
              {selectedOffice && (
                <Badge variant="outline" className="gap-1 bg-background text-xs py-0.5">
                  <Building2 className="size-3 text-muted-foreground" />
                  {selectedOffice.name}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectOffice('');
                      onSelectDepartment('');
                      onSelectInternship('');
                    }}
                    className="ml-1 rounded-full hover:bg-muted p-0.5"
                  >
                    <X className="size-2.5" />
                  </button>
                </Badge>
              )}
              {selectedDept && (
                <Badge variant="outline" className="gap-1 bg-background text-xs py-0.5">
                  <Briefcase className="size-3 text-muted-foreground" />
                  {selectedDept.name}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDepartment('');
                      onSelectInternship('');
                    }}
                    className="ml-1 rounded-full hover:bg-muted p-0.5"
                  >
                    <X className="size-2.5" />
                  </button>
                </Badge>
              )}
              {selectedInternship && (
                <Badge variant="outline" className="gap-1 bg-background text-xs py-0.5">
                  <User className="size-3 text-muted-foreground" />
                  {selectedInternship.internProfile?.user?.fullName}
                  <button
                    type="button"
                    onClick={() => onSelectInternship('')}
                    className="ml-1 rounded-full hover:bg-muted p-0.5"
                  >
                    <X className="size-2.5" />
                  </button>
                </Badge>
              )}
              {selectedMonth && (
                <Badge variant="outline" className="gap-1 bg-background text-xs py-0.5">
                  <Calendar className="size-3 text-muted-foreground" />
                  Bulan {MONTH_OPTIONS.find((m) => m.value === String(selectedMonth))?.label}
                  <button
                    type="button"
                    onClick={() => onSelectMonth(undefined)}
                    className="ml-1 rounded-full hover:bg-muted p-0.5"
                  >
                    <X className="size-2.5" />
                  </button>
                </Badge>
              )}
              {selectedYear && (
                <Badge variant="outline" className="gap-1 bg-background text-xs py-0.5">
                  <Calendar className="size-3 text-muted-foreground" />
                  Tahun {selectedYear}
                  <button
                    type="button"
                    onClick={() => onSelectYear(undefined)}
                    className="ml-1 rounded-full hover:bg-muted p-0.5"
                  >
                    <X className="size-2.5" />
                  </button>
                </Badge>
              )}
            </div>
          )}
        </CardHeader>

        {/* ─── Kontrol Filter Dropdown & Pencarian Peserta ─── */}
        <CardContent
          className={`px-3 sm:px-6 pt-0 ${showAdvancedFilter ? 'block' : 'hidden sm:block'}`}
        >
          <div className="grid grid-cols-1 gap-2.5 @xl/main:grid-cols-2 @4xl/main:grid-cols-3 @wide/main:grid-cols-5 pt-2.5 border-t">
            {/* 1. Dropdown Kantor */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Building2 className="size-3.5 text-primary" />
                1. Kantor
              </span>
              <Select
                value={selectedOfficeId || '__all__'}
                onValueChange={(val) => onSelectOffice(val === '__all__' ? '' : val)}
              >
                <SelectTrigger className="w-full h-9 pointer-coarse:h-11 text-xs">
                  <SelectValue placeholder="Semua Kantor (Semua)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua Kantor (Semua)</SelectItem>
                  {offices.map((office) => (
                    <SelectItem key={office.id} value={office.id}>
                      {office.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 2. Dropdown Departemen */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Briefcase className="size-3.5 text-primary" />
                2. Departemen
              </span>
              <Select
                value={selectedDepartmentId || '__all__'}
                onValueChange={(val) => onSelectDepartment(val === '__all__' ? '' : val)}
                disabled={!selectedOfficeId && offices.length > 0}
              >
                <SelectTrigger className="w-full h-9 pointer-coarse:h-11 text-xs">
                  <SelectValue
                    placeholder={
                      !selectedOfficeId ? 'Pilih Kantor dahulu' : 'Semua Departemen (Semua)'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua Departemen (Semua)</SelectItem>
                  {availableDepartments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 3. Combobox Peserta Magang */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <User className="size-3.5 text-primary" />
                3. Peserta Magang
              </span>
              <Popover open={internPopoverOpen} onOpenChange={setInternPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    // biome-ignore lint/a11y/useSemanticElements: Combobox pattern menggunakan button trigger popover
                    role="combobox"
                    aria-expanded={internPopoverOpen}
                    className="h-9 pointer-coarse:h-11 w-full justify-between gap-2 px-3 font-normal text-xs"
                  >
                    <span className="min-w-0 truncate text-left">
                      {selectedInternship
                        ? `${selectedInternship.internProfile?.user?.fullName ?? 'Magang'}${
                            selectedInternship.internProfile?.studentNumber
                              ? ` (${selectedInternship.internProfile.studentNumber})`
                              : ''
                          }`
                        : 'Semua Peserta (Semua)'}
                    </span>
                    <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0">
                  <Command>
                    <CommandInput placeholder="Cari nama, NIM, atau kampus..." />
                    <CommandList className="max-h-64">
                      <CommandEmpty>Peserta tidak ditemukan.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__ Semua Peserta Magang"
                          onSelect={() => {
                            onSelectInternship('');
                            setInternPopoverOpen(false);
                          }}
                          className="cursor-pointer gap-2 text-xs"
                        >
                          <Check
                            className={cn(
                              'size-3.5 shrink-0',
                              !selectedInternshipId ? 'opacity-100' : 'opacity-0',
                            )}
                          />
                          <span>Semua Peserta Magang (Semua)</span>
                        </CommandItem>
                        {availableInternships.map((intern) => {
                          const name = intern.internProfile?.user?.fullName ?? 'Magang';
                          const nim = intern.internProfile?.studentNumber ?? '';
                          const email = intern.internProfile?.user?.email ?? '';
                          const inst = intern.internProfile?.institution?.name ?? '';
                          return (
                            <CommandItem
                              key={intern.id}
                              value={`${name} ${nim} ${email} ${inst}`}
                              onSelect={() => {
                                onSelectInternship(intern.id);
                                setInternPopoverOpen(false);
                              }}
                              className="cursor-pointer gap-2 text-xs"
                            >
                              <Check
                                className={cn(
                                  'size-3.5 shrink-0',
                                  selectedInternshipId === intern.id ? 'opacity-100' : 'opacity-0',
                                )}
                              />
                              <span className="min-w-0 flex-1 break-words">
                                {name}
                                {nim ? ` (${nim})` : ''}
                              </span>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* 4. Dropdown Bulan */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Calendar className="size-3.5 text-primary" />
                4. Bulan
              </span>
              <Select
                value={selectedMonth ? String(selectedMonth) : '__all__'}
                onValueChange={(val) => onSelectMonth(val === '__all__' ? undefined : Number(val))}
              >
                <SelectTrigger className="w-full h-9 pointer-coarse:h-11 text-xs">
                  <SelectValue placeholder="Semua Bulan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua Bulan</SelectItem>
                  {MONTH_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 5. Dropdown Tahun */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Calendar className="size-3.5 text-primary" />
                5. Tahun
              </span>
              <Select
                value={selectedYear ? String(selectedYear) : '__all__'}
                onValueChange={(val) => onSelectYear(val === '__all__' ? undefined : Number(val))}
              >
                <SelectTrigger className="w-full h-9 pointer-coarse:h-11 text-xs">
                  <SelectValue placeholder="Semua Tahun" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua Tahun</SelectItem>
                  {YEAR_OPTIONS.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── State Loading & Error ─── */}
      {isPending ? (
        <Card>
          <TableLoader label="Memuat laporan absensi..." />
        </Card>
      ) : isError ? (
        <ReportError message={errorMessage} onRetry={onRetry} />
      ) : (
        /* ─── Tampilan Konten Laporan Absensi (Semua atau Per Peserta) ─── */
        <div className="flex flex-col gap-4 sm:gap-6">
          {/* Card Info Peserta (Jika Sedang Memfilter 1 Peserta Spesifik) */}
          {selectedInternship && (
            <div className="grid grid-cols-1 gap-4 @3xl/main:grid-cols-3">
              <Card className="col-span-1 gap-2 py-0 @3xl/main:col-span-2">
                <CardHeader className="p-4 pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <User className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="break-words text-base font-bold text-foreground">
                          {selectedInternship.internProfile?.user?.fullName}
                        </h2>
                        <p className="break-all text-xs text-muted-foreground">
                          {selectedInternship.internProfile?.studentNumber
                            ? `NIM: ${selectedInternship.internProfile.studentNumber} • `
                            : ''}
                          {selectedInternship.internProfile?.user?.email}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={selectedInternship.status} />
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="size-3.5 text-primary" />
                    <span>{selectedInternship.internProfile?.institution?.name ?? 'Instansi'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Building2 className="size-3.5 text-primary" />
                    <span>{selectedInternship.officeLocation?.name ?? 'Kantor'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Briefcase className="size-3.5 text-primary" />
                    <span>{selectedInternship.department?.name ?? 'Departemen'}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Ringkasan Kehadiran Peserta Terpilih */}
              <Card className="col-span-1 flex flex-col justify-between gap-2 border-border/70 p-3 sm:p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Ringkasan Kehadiran
                  </span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                    {Math.round((totalPresent / Math.max(1, filteredRows.length)) * 100)}% Kehadiran
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-md border bg-muted/30 p-2">
                    <div className="text-lg font-bold font-mono text-foreground">
                      {filteredRows.length}
                    </div>
                    <div className="text-[10px] text-muted-foreground">Total Rekap</div>
                  </div>
                  <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2">
                    <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      {totalPresent}
                    </div>
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                      Hadir Tepat
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
                  <span>Total Jam Kerja:</span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {Math.round(totalWorkMinutes / 60)} Jam ({totalWorkMinutes} mnt)
                  </span>
                </div>
              </Card>
            </div>
          )}

          {/* Statistik Global jika melihat semua peserta */}
          {!selectedInternship && (
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5 @3xl/main:grid-cols-4">
              <Card className="flex flex-col justify-between gap-0.5 border-border/70 p-2.5 sm:p-3 shadow-2xs">
                <div className="truncate text-xs font-medium text-muted-foreground">
                  Total Rekap
                </div>
                <div className="font-mono text-lg sm:text-xl font-bold text-foreground leading-tight">
                  {filteredRows.length}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">Log kehadiran</div>
              </Card>
              <Card className="flex flex-col justify-between gap-0.5 border-border/70 p-2.5 sm:p-3 shadow-2xs">
                <div className="truncate text-xs font-medium text-muted-foreground">
                  Hadir Tepat Waktu
                </div>
                <div className="font-mono text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 leading-tight">
                  {totalPresent}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">Status Present</div>
              </Card>
              <Card className="flex flex-col justify-between gap-0.5 border-border/70 p-2.5 sm:p-3 shadow-2xs">
                <div className="truncate text-xs font-medium text-muted-foreground">Terlambat</div>
                <div className="font-mono text-lg sm:text-xl font-bold text-amber-600 dark:text-amber-400 leading-tight">
                  {totalLate}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">Status Late</div>
              </Card>
              <Card className="flex flex-col justify-between gap-0.5 border-border/70 p-2.5 sm:p-3 shadow-2xs">
                <div className="truncate text-xs font-medium text-muted-foreground">
                  Total Jam Kerja
                </div>
                <div className="font-mono text-lg sm:text-xl font-bold text-foreground leading-tight">
                  {Math.round(totalWorkMinutes / 60)} Jam
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {totalWorkMinutes} menit kerja
                </div>
              </Card>
            </div>
          )}

          {/* ─── Toolbar Search & Ekspor + Tabel / Kartu Riwayat Absensi ─── */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-row items-center justify-between gap-2 rounded-xl border bg-card p-2.5 sm:p-4 shadow-xs">
              <div className="relative flex-1 @xl/main:max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  placeholder="Cari peserta, NIM, atau kantor..."
                  value={searchTableQuery}
                  onChange={(e) => setSearchTableQuery(e.target.value)}
                  className="h-9 pointer-coarse:h-11 pl-9 pr-10 text-base md:text-xs w-full"
                />
                {searchTableQuery && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setSearchTableQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex size-7 pointer-coarse:size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenExportDialog}
                disabled={isExporting}
                className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs shrink-0"
              >
                <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="sm:hidden">{isExporting ? 'Ekspor...' : 'Excel'}</span>
                <span className="hidden sm:inline">
                  {isExporting
                    ? 'Mengekspor...'
                    : statusFilter !== 'ALL'
                      ? `Ekspor Excel (${STATUS_TAGS.find((t) => t.value === statusFilter)?.label ?? statusFilter})`
                      : 'Ekspor Excel (.xlsx)'}
                </span>
              </Button>
            </div>

            {(() => {
              const reportTitle = selectedInternship
                ? `Catatan Riwayat Absensi: ${selectedInternship.internProfile?.user?.fullName}`
                : 'Seluruh Catatan Riwayat Absensi';
              const reportDescription =
                totalItems != null
                  ? `Menampilkan ${filteredRows.length} data di halaman ini dari total ${totalItems} catatan absensi${
                      totalPages > 1 ? ` (Halaman ${page} dari ${totalPages})` : ''
                    }`
                  : `Menampilkan ${filteredRows.length} dari total ${rows.length} catatan absensi`;
              const emptyMessage =
                searchTableQuery || statusFilter !== 'ALL'
                  ? 'Coba sesuaikan kata kunci pencarian atau tag status yang dipilih.'
                  : 'Data absensi untuk kriteria ini belum tersedia. Klik "Semua Data" untuk melihat seluruh riwayat.';
              const emptyAction =
                !isAllActive || statusFilter !== 'ALL' || searchTableQuery ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleQueryAllClick}
                    className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs"
                  >
                    <RotateCcw className="size-3.5" />
                    Tampilkan Semua Data
                  </Button>
                ) : undefined;

              const columns = [
                ...(!selectedInternship
                  ? [{ label: 'Peserta Magang' }, { label: 'Penempatan' }]
                  : []),
                { label: 'Tanggal' },
                { label: 'Status' },
                { label: 'Jam Masuk' },
                { label: 'Jam Keluar' },
                { label: 'Durasi Kerja' },
              ];

              return (
                <ResponsiveDataView
                  rows={filteredRows}
                  rowKey={(row) => `${row.date}-${row.email}-${row.checkInAt ?? 'none'}`}
                  tableBreakpoint="wide"
                  compactHeader={{
                    title: reportTitle,
                    description: reportDescription,
                  }}
                  emptyState={{
                    icon: Calendar,
                    title: 'Belum ada data absensi yang sesuai.',
                    message: emptyMessage,
                    action: emptyAction,
                  }}
                  desktop={
                    <DataTableCard
                      title={reportTitle}
                      description={reportDescription}
                      columns={columns}
                      isEmpty={filteredRows.length === 0}
                      emptyIcon={Calendar}
                      emptyTitle="Belum ada data absensi yang sesuai."
                      emptyMessage={emptyMessage}
                      emptyAction={emptyAction}
                    >
                      {filteredRows.map((row) => (
                        <tr
                          key={`${row.date}-${row.email}-${row.checkInAt ?? 'none'}`}
                          className="border-b last:border-0 hover:bg-muted/40 transition-colors"
                        >
                          {!selectedInternship && (
                            <td className="px-4 py-3.5">
                              <div className="flex flex-col">
                                <span className="font-medium text-foreground">{row.intern}</span>
                                <span className="text-xs text-muted-foreground">
                                  {row.studentNumber !== '-' ? row.studentNumber : row.email}
                                </span>
                              </div>
                            </td>
                          )}

                          {!selectedInternship && (
                            <td className="px-4 py-3.5 text-xs">
                              <div className="flex flex-col gap-0.5">
                                <span className="font-medium text-foreground flex items-center gap-1">
                                  <Building2 className="size-3 shrink-0 text-muted-foreground" />
                                  {row.office}
                                </span>
                                <span className="text-muted-foreground flex items-center gap-1">
                                  <Briefcase className="size-3 shrink-0 text-muted-foreground" />
                                  {row.department}
                                </span>
                              </div>
                            </td>
                          )}

                          <td className="px-4 py-3.5 font-medium whitespace-nowrap">
                            {formatDate(row.date)}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={row.status} />
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{row.checkInAt ?? '-'}</span>
                              <AttendanceMethodBadge method={row.checkInMethod} />
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{row.checkOutAt ?? '-'}</span>
                              <AttendanceMethodBadge method={row.checkOutMethod} />
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-muted-foreground whitespace-nowrap">
                            {row.totalWorkMinutes != null ? (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="size-3 text-muted-foreground" />
                                {row.totalWorkMinutes} mnt
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                        </tr>
                      ))}
                    </DataTableCard>
                  }
                  renderCard={(row) => (
                    <DataCard
                      title={selectedInternship ? formatDate(row.date) : row.intern}
                      subtitle={
                        selectedInternship
                          ? `${row.office} • ${row.department}`
                          : row.studentNumber !== '-'
                            ? `${row.studentNumber} • ${row.email}`
                            : row.email
                      }
                      badge={<StatusBadge status={row.status} />}
                      fields={[
                        ...(!selectedInternship
                          ? [
                              {
                                label: 'Penempatan',
                                value: `${row.office} • ${row.department}`,
                              },
                              {
                                label: 'Tanggal',
                                value: formatDate(row.date),
                              },
                            ]
                          : []),
                        {
                          label: 'Jam Masuk / Keluar',
                          value: `${row.checkInAt ?? '-'} / ${row.checkOutAt ?? '-'}`,
                        },
                        ...(row.checkInMethod || row.checkOutMethod
                          ? [
                              {
                                label: 'Kanal Presensi',
                                value: (
                                  <AttendanceMethodPair
                                    checkInMethod={row.checkInMethod}
                                    checkOutMethod={row.checkOutMethod}
                                  />
                                ),
                              },
                            ]
                          : []),
                        {
                          label: 'Durasi Kerja',
                          value: row.totalWorkMinutes != null ? `${row.totalWorkMinutes} mnt` : '-',
                        },
                      ]}
                    />
                  )}
                  pagination={
                    totalPages > 1 && onPageChange ? (
                      <TablePagination
                        page={page}
                        totalPages={totalPages}
                        description={
                          <span>
                            Menampilkan baris {(page - 1) * limit + 1} -{' '}
                            {Math.min(page * limit, totalItems ?? rows.length)} dari{' '}
                            <strong className="font-semibold text-foreground">
                              {totalItems ?? rows.length}
                            </strong>{' '}
                            catatan absensi
                          </span>
                        }
                        onPageChange={onPageChange}
                      />
                    ) : undefined
                  }
                />
              );
            })()}
          </div>
        </div>
      )}

      <FilteredExcelExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        title="Ekspor Laporan Absensi (.xlsx)"
        description="Pastikan cakupan status, kantor, departemen, peserta, dan periode sebelum mengunduh file Excel."
        isExporting={isExporting}
        onConfirmExport={handleConfirmExport}
        activeScopeSummary={[
          `Status: ${STATUS_TAGS.find((t) => t.value === exportStatus)?.label ?? 'Semua Status'}`,
          `Kantor: ${selectedOffice?.name ?? 'Semua Kantor'}`,
          `Departemen: ${selectedDept?.name ?? 'Semua Departemen'}`,
          `Peserta: ${selectedInternship?.internProfile?.user?.fullName ?? 'Semua Peserta'}`,
          `Periode: ${selectedMonth ? (MONTH_OPTIONS.find((m) => m.value === String(selectedMonth))?.label ?? selectedMonth) : 'Semua Bulan'} ${selectedYear ?? ''}`.trim(),
          ...(searchTableQuery.trim() ? [`Kata kunci: "${searchTableQuery.trim()}"`] : []),
        ]}
        quickPresets={[
          {
            id: 'att-all',
            label: 'Semua Status',
            active: exportStatus === 'ALL',
            onSelect: () => setExportStatus('ALL'),
          },
          {
            id: 'att-late',
            label: 'Terlambat Saja',
            active: exportStatus === 'LATE',
            onSelect: () => setExportStatus('LATE'),
          },
          {
            id: 'att-absent',
            label: 'Alpha Saja',
            active: exportStatus === 'ABSENT',
            onSelect: () => setExportStatus('ABSENT'),
          },
        ]}
      >
        <div className="space-y-1.5">
          <label
            htmlFor="export-attendance-status"
            className="text-xs font-medium text-muted-foreground"
          >
            Status Kehadiran
          </label>
          <Select value={exportStatus} onValueChange={setExportStatus}>
            <SelectTrigger id="export-attendance-status" className="w-full">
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
      </FilteredExcelExportDialog>
    </div>
  );
}
