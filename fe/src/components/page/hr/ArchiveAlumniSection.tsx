'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/atoms/tabs';
import { StatCard } from '@/components/organisms/dashboard/StatCard';
import { FilteredExcelExportDialog } from '@/components/organisms/reporting/FilteredExcelExportDialog';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type {
  AlumniResumeRow,
  ArchiveAnalyticsSummary,
  ArchiveListQuery,
  ArchivePreviewResult,
  ArchiveStatusFilter,
  InstitutionArchiveStat,
} from '@/types/api/archive.types';
import { formatInternshipDuration, formatShortDateId } from '@/utils/archive-duration';
import { buildPublicVerifyPath } from '@/utils/certificate-retention';
import { getGradeBadgeClass } from '@/utils/evaluation-grade';
import {
  AlertCircle,
  Archive,
  Award,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Play,
  RotateCcw,
  School,
  Search,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export interface ArchiveAlumniSectionProps {
  state: {
    summary: ArchiveAnalyticsSummary | null;
    isSummaryPending: boolean;
    isSummaryError: boolean;
    summaryErrorMessage?: string;
    alumni: AlumniResumeRow[];
    isAlumniPending: boolean;
    isAlumniError: boolean;
    alumniErrorMessage?: string;
    page: number;
    totalPages: number;
    totalItems: number;
    limit: number;
    preview: ArchivePreviewResult | null;
    isPreviewPending: boolean;
    filters: ArchiveListQuery;
    selectedInstitutionName?: string | null;
    offices: Array<{ id: string; name: string | null }>;
    departments: Array<{ id: string; name: string | null; code?: string | null }>;
    isRunningArchive: boolean;
    isExporting: boolean;
  };
  actions: {
    onFilterChange: (patch: Partial<ArchiveListQuery>) => void;
    onResetFilters: () => void;
    onPageChange: (page: number) => void;
    onExportExcel: (overrideQuery?: Partial<ArchiveListQuery>) => Promise<void>;
    onOpenPreviewDialog: () => void;
    onRunArchiveBatch: (internshipId?: string) => Promise<void>;
    onRetry: () => void;
  };
}

const ARCHIVE_STATUS_OPTIONS: Array<{
  value: ArchiveStatusFilter;
  label: string;
  shortLabel: string;
}> = [
  { value: 'ALL_FINISHED', label: 'Semua Alumni (Selesai & Arsip)', shortLabel: 'Semua Alumni' },
  { value: 'ARCHIVED', label: 'Sudah Diarsipkan', shortLabel: 'Sudah Diarsipkan' },
  {
    value: 'CERTIFICATE_GENERATED',
    label: 'Sertifikat Terbit (<60 Hari)',
    shortLabel: 'Sertifikat Terbit',
  },
  { value: 'COMPLETED', label: 'Selesai Magang', shortLabel: 'Selesai Magang' },
  {
    value: 'ELIGIBLE_CRON',
    label: 'Siap Arsip (>=60 Hari Inaktif)',
    shortLabel: 'Siap Arsip (>=60h)',
  },
];

const ASPECT_LABELS: Array<{
  key: keyof NonNullable<AlumniResumeRow['evaluation']>;
  label: string;
}> = [
  { key: 'disciplineScore', label: 'Kedisiplinan (Basis Presensi)' },
  { key: 'responsibilityScore', label: 'Tanggung Jawab' },
  { key: 'teamworkScore', label: 'Kerja Sama Tim' },
  { key: 'communicationScore', label: 'Komunikasi' },
  { key: 'technicalScore', label: 'Kompetensi Teknis' },
  { key: 'initiativeScore', label: 'Inisiatif & Etika Kerja' },
];

export function ArchiveAlumniSection({ state, actions }: ArchiveAlumniSectionProps) {
  const [activeTab, setActiveTab] = useState<'campus' | 'alumni'>('campus');
  const [selectedResume, setSelectedResume] = useState<AlumniResumeRow | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportFilters, setExportFilters] = useState<ArchiveListQuery>({});

  const totals = state.summary?.totals;
  const byInstitution = state.summary?.byInstitution ?? [];
  const byDepartment = state.summary?.byDepartment ?? [];
  const byOffice = state.summary?.byOffice ?? [];
  const byYear = state.summary?.byYear ?? [];

  const activeDropdownFilterCount = [
    Boolean(state.filters.year),
    Boolean(state.filters.officeLocationId),
    Boolean(state.filters.departmentId),
    Boolean(state.filters.status && state.filters.status !== 'ALL_FINISHED'),
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(
    state.filters.keyword ||
      state.filters.institutionId ||
      state.filters.officeLocationId ||
      state.filters.departmentId ||
      state.filters.year ||
      (state.filters.status && state.filters.status !== 'ALL_FINISHED'),
  );

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from(
    new Set([currentYear, currentYear - 1, currentYear - 2, ...byYear.map((y) => y.year)]),
  ).sort((a, b) => b - a);

  const handleFilterByInstitution = (inst: InstitutionArchiveStat) => {
    actions.onFilterChange({ institutionId: inst.institutionId, page: 1 });
    setActiveTab('alumni');
  };

  const handleOpenBatchModal = () => {
    setPreviewOpen(true);
    actions.onOpenPreviewDialog();
  };

  const handleConfirmBatchRun = async () => {
    await actions.onRunArchiveBatch();
    setPreviewOpen(false);
  };

  const handleOpenExportDialog = () => {
    setExportFilters({
      status: state.filters.status ?? 'ALL_FINISHED',
      year: state.filters.year,
      officeLocationId: state.filters.officeLocationId,
      departmentId: state.filters.departmentId,
      institutionId: state.filters.institutionId,
      keyword: state.filters.keyword,
    });
    setExportDialogOpen(true);
  };

  const handleConfirmExport = async () => {
    await actions.onExportExcel(exportFilters);
    setExportDialogOpen(false);
  };

  const exportStatusLabel =
    ARCHIVE_STATUS_OPTIONS.find((opt) => opt.value === (exportFilters.status ?? 'ALL_FINISHED'))
      ?.shortLabel ?? 'Semua Alumni';
  const exportScopeChips: string[] = [
    `Status: ${exportStatusLabel}`,
    ...(exportFilters.year ? [`Tahun: ${exportFilters.year}`] : []),
    ...(exportFilters.officeLocationId
      ? [
          `Kantor: ${state.offices.find((o) => o.id === exportFilters.officeLocationId)?.name ?? 'Terpilih'}`,
        ]
      : []),
    ...(exportFilters.departmentId
      ? [
          `Bidang: ${state.departments.find((d) => d.id === exportFilters.departmentId)?.name ?? 'Terpilih'}`,
        ]
      : []),
    ...(exportFilters.institutionId
      ? [`Kampus: ${state.selectedInstitutionName || 'Terpilih'}`]
      : []),
    ...(exportFilters.keyword?.trim() ? [`Kata kunci: "${exportFilters.keyword.trim()}"`] : []),
  ];

  const activeExportButtonLabel =
    state.filters.status === 'ARCHIVED' ? 'Ekspor Excel (Arsip)' : 'Ekspor Excel (.xlsx)';

  const rangeStart = state.totalItems === 0 ? 0 : (state.page - 1) * state.limit + 1;
  const rangeEnd = Math.min(state.page * state.limit, state.totalItems);

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-3 sm:gap-4 @3xl/main:flex-row @3xl/main:items-center @3xl/main:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 text-xl font-bold text-foreground @xl/main:text-2xl">
            <Archive className="size-5 sm:size-6 shrink-0 text-primary" />
            <span>Arsip &amp; Analitik Alumni Magang</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Rekap peserta selesai magang, sebaran asal kampus/sekolah, nilai &amp; mentor, serta
            otomatisasi pembersihan absensi &amp; lampiran setelah 60 hari inaktif.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button
            type="button"
            variant="outline"
            onClick={handleOpenExportDialog}
            disabled={state.isExporting}
            className="min-h-10 gap-1.5 text-xs sm:text-sm pointer-coarse:min-h-11"
          >
            {state.isExporting ? (
              <Loader2 className="size-4 animate-spin shrink-0" />
            ) : (
              <FileSpreadsheet className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <span className="truncate sm:hidden">
              {state.filters.status === 'ARCHIVED' ? 'Excel (Arsip)' : 'Ekspor Excel'}
            </span>
            <span className="hidden sm:inline">{activeExportButtonLabel}</span>
          </Button>
          <Button
            type="button"
            onClick={handleOpenBatchModal}
            disabled={state.isRunningArchive}
            className="min-h-10 gap-1.5 text-xs sm:text-sm pointer-coarse:min-h-11"
          >
            <Archive className="size-4 shrink-0" />
            <span className="truncate sm:hidden">Arsipkan (&gt;60h)</span>
            <span className="hidden sm:inline">Arsipkan Otomatis (&gt;60 Hari Inaktif)</span>
          </Button>
        </div>
      </header>

      {/* KPI Metrics */}
      {state.isSummaryError ? (
        <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/5 p-4 text-destructive">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">Gagal memuat statistik alumni</p>
              <p className="text-xs opacity-90">
                {state.summaryErrorMessage ?? 'Terjadi kendala saat menghubungi server.'}
              </p>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={actions.onRetry}>
            <RotateCcw className="mr-1.5 size-3.5" />
            Coba Lagi
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 @wide/main:grid-cols-4">
          <StatCard
            icon={Users}
            label="Total Alumni Magang PLN"
            value={state.isSummaryPending ? '...' : (totals?.totalAlumni ?? 0)}
            description={`${totals?.archivedCount ?? 0} arsip · ${totals?.awaitingArchiveCount ?? 0} selesai aktif`}
            tone="primary"
          />
          <StatCard
            icon={School}
            label="Kampus / Sekolah Asal"
            value={state.isSummaryPending ? '...' : (totals?.uniqueInstitutionsCount ?? 0)}
            description={`${totals?.uniqueMajorsCount ?? 0} program studi / jurusan`}
            tone="info"
          />
          <StatCard
            icon={Archive}
            label="Siap Diarsipkan (>= 60 Hari)"
            value={state.isSummaryPending ? '...' : (totals?.eligibleForArchiveCount ?? 0)}
            description="Peserta selesai inaktif 2 bulan"
            tone={(totals?.eligibleForArchiveCount ?? 0) > 0 ? 'warning' : 'success'}
          />
          <StatCard
            icon={Award}
            label="Rata-rata Nilai & Durasi"
            value={
              state.isSummaryPending
                ? '...'
                : totals?.averageFinalScore != null
                  ? totals.averageFinalScore.toFixed(1)
                  : '-'
            }
            description={`Durasi rerata: ${formatInternshipDuration(null, null, totals?.averageDurationDays)}`}
            tone="success"
          />
        </div>
      )}

      {/* Filter Toolbar */}
      <Card className="gap-3 p-3 sm:p-4">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={state.filters.keyword ?? ''}
                onChange={(e) => actions.onFilterChange({ keyword: e.target.value, page: 1 })}
                placeholder="Cari nama, NIM, kampus, mentor..."
                className="min-h-10 pl-9 text-base md:text-sm pointer-coarse:min-h-11"
              />
            </div>

            <Button
              type="button"
              variant={showMobileFilters || activeDropdownFilterCount > 0 ? 'secondary' : 'outline'}
              onClick={() => setShowMobileFilters((prev) => !prev)}
              aria-expanded={showMobileFilters}
              className="min-h-10 shrink-0 gap-1.5 px-3 text-xs pointer-coarse:min-h-11 @xl/main:hidden"
            >
              <SlidersHorizontal className="size-3.5" />
              <span>
                Filter{activeDropdownFilterCount > 0 ? ` (${activeDropdownFilterCount})` : ''}
              </span>
            </Button>
          </div>

          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none sm:flex-wrap">
            <span className="mr-1 hidden shrink-0 text-xs font-medium text-muted-foreground sm:inline">
              Status:
            </span>
            {ARCHIVE_STATUS_OPTIONS.map((opt) => {
              const current = state.filters.status ?? 'ALL_FINISHED';
              const isActive = current === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => actions.onFilterChange({ status: opt.value, page: 1 })}
                  className={`min-h-8 shrink-0 pointer-coarse:min-h-11 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`${showMobileFilters ? 'grid' : 'hidden'} grid-cols-1 gap-2.5 border-t pt-2.5 @xl/main:grid @xl/main:grid-cols-3`}
        >
          <Select
            value={state.filters.year ? String(state.filters.year) : 'ALL'}
            onValueChange={(val) =>
              actions.onFilterChange({ year: val === 'ALL' ? undefined : Number(val), page: 1 })
            }
          >
            <SelectTrigger className="w-full min-h-10 pointer-coarse:min-h-11">
              <SelectValue placeholder="Semua Tahun" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Tahun</SelectItem>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  Tahun {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={state.filters.officeLocationId || 'ALL'}
            onValueChange={(val) =>
              actions.onFilterChange({
                officeLocationId: val === 'ALL' ? undefined : val,
                page: 1,
              })
            }
          >
            <SelectTrigger className="w-full min-h-10 pointer-coarse:min-h-11">
              <SelectValue placeholder="Semua Kantor PLN" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kantor PLN</SelectItem>
              {state.offices.map((office) => (
                <SelectItem key={office.id} value={office.id}>
                  {office.name ?? '-'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={state.filters.departmentId || 'ALL'}
            onValueChange={(val) =>
              actions.onFilterChange({
                departmentId: val === 'ALL' ? undefined : val,
                page: 1,
              })
            }
          >
            <SelectTrigger className="w-full min-h-10 pointer-coarse:min-h-11">
              <SelectValue placeholder="Semua Bidang / Departemen" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Bidang / Departemen</SelectItem>
              {state.departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name ?? dept.code ?? '-'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {(state.filters.institutionId || hasActiveFilters) && (
          <div className="flex flex-wrap items-center gap-2 border-t pt-2.5">
            {state.filters.institutionId && (
              <Badge variant="secondary" className="gap-1.5 py-1.5 pl-2.5 pr-1.5 text-xs">
                <School className="size-3.5 text-primary" />
                <span>Kampus: {state.selectedInstitutionName || state.filters.institutionId}</span>
                <button
                  type="button"
                  onClick={() => actions.onFilterChange({ institutionId: undefined, page: 1 })}
                  className="rounded p-0.5 hover:bg-muted-foreground/20"
                  aria-label="Hapus filter kampus"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={actions.onResetFilters}
                className="min-h-9 gap-1.5 text-xs text-muted-foreground pointer-coarse:min-h-11"
              >
                <RotateCcw className="size-3.5" />
                Reset Filter
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Main Content Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val === 'alumni' ? 'alumni' : 'campus')}
      >
        <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:w-auto">
          <TabsTrigger value="campus" className="min-h-9 pointer-coarse:min-h-11">
            <span className="truncate sm:hidden">Kampus ({byInstitution.length})</span>
            <span className="hidden sm:inline">
              Rekap Kampus &amp; Sekolah ({byInstitution.length})
            </span>
          </TabsTrigger>
          <TabsTrigger value="alumni" className="min-h-9 pointer-coarse:min-h-11">
            <span className="truncate sm:hidden">Alumni ({state.totalItems})</span>
            <span className="hidden sm:inline">Daftar Resume Alumni ({state.totalItems})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="campus" className="space-y-4 sm:space-y-6">
          {state.isSummaryPending ? (
            <Card className="p-0">
              <TableLoader label="Menghitung rekap asal kampus & sekolah alumni..." />
            </Card>
          ) : byInstitution.length === 0 ? (
            <Card className="p-0">
              <TableEmptyState
                icon={School}
                title="Belum Ada Data Alumni Kampus / Sekolah"
                message="Peserta yang telah menyelesaikan program magang atau diarsipkan akan muncul pada rekap asal institusi di sini."
              />
            </Card>
          ) : (
            <ResponsiveDataView
              rows={byInstitution}
              rowKey={(inst) => inst.institutionId}
              tableBreakpoint="wide"
              compactHeader={{
                title: 'Asal Kampus & Sekolah Peserta Magang',
                description: `${byInstitution.length} institusi · Total ${totals?.totalAlumni ?? 0} alumni`,
              }}
              desktop={
                <DataTableCard
                  title="Rekap Asal Kampus & Sekolah"
                  description="Klik tombol Lihat Alumni untuk menelusuri resume peserta dari institusi terkait."
                  columns={[
                    { label: 'Kampus / Sekolah' },
                    { label: 'Kota / Provinsi' },
                    { label: 'Alumni', className: 'px-4 py-3 text-center font-medium' },
                    { label: 'Arsip', className: 'px-4 py-3 text-center font-medium' },
                    { label: 'Rata-rata Nilai', className: 'px-4 py-3 text-center font-medium' },
                    { label: 'Durasi Rerata' },
                    { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
                  ]}
                  isEmpty={false}
                  emptyIcon={School}
                  emptyMessage="Belum ada data institusi."
                >
                  {byInstitution.map((inst) => (
                    <tr
                      key={inst.institutionId}
                      className="border-b transition-colors last:border-0 hover:bg-muted/30"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="font-semibold text-foreground break-words">
                            {inst.institutionName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {inst.educationLevelName} · {inst.majorsCount} prodi/jurusan
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {[inst.city, inst.province].filter(Boolean).join(', ') || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Badge variant="default" className="font-mono font-bold tabular-nums">
                          {inst.alumniCount}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Badge variant="outline" className="font-mono tabular-nums">
                          {inst.archivedCount}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-sm font-semibold">
                        {inst.averageScore != null ? inst.averageScore.toFixed(1) : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                        {formatInternshipDuration(null, null, inst.averageDurationDays)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleFilterByInstitution(inst)}
                          className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
                        >
                          <Users className="size-3.5" />
                          Lihat Alumni
                        </Button>
                      </td>
                    </tr>
                  ))}
                </DataTableCard>
              }
              renderCard={(inst) => (
                <DataCard
                  title={inst.institutionName}
                  subtitle={[inst.educationLevelName, inst.city].filter(Boolean).join(' · ')}
                  badge={<Badge className="font-mono font-bold">{inst.alumniCount} Alumni</Badge>}
                  fields={[
                    {
                      label: 'Status Arsip',
                      value: `${inst.archivedCount} dari ${inst.alumniCount} diarsipkan`,
                    },
                    {
                      label: 'Program Studi',
                      value: `${inst.majorsCount} prodi/jurusan`,
                    },
                    {
                      label: 'Rata-rata Nilai',
                      value:
                        inst.averageScore != null ? `${inst.averageScore.toFixed(1)} / 100` : '-',
                    },
                    {
                      label: 'Durasi Rerata',
                      value: formatInternshipDuration(null, null, inst.averageDurationDays),
                    },
                  ]}
                  primaryAction={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleFilterByInstitution(inst)}
                      className="min-h-9 w-full gap-1.5 pointer-coarse:min-h-11"
                    >
                      <Users className="size-3.5" />
                      Telusuri Alumni ({inst.alumniCount})
                    </Button>
                  }
                />
              )}
            />
          )}

          {/* Breakdown Departemen & Kantor / Tahun */}
          {byInstitution.length > 0 && (
            <div className="grid grid-cols-1 gap-4 @wide/main:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Building2 className="size-4 text-primary" />
                    Sebaran Alumni per Departemen
                  </CardTitle>
                  <CardDescription>
                    Jumlah peserta selesai/arsip beserta rata-rata nilai akhir per bidang
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {byDepartment.map((dept) => {
                    const pct =
                      totals && totals.totalAlumni > 0
                        ? Math.round((dept.alumniCount / totals.totalAlumni) * 100)
                        : 0;
                    return (
                      <div key={dept.departmentId} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-foreground">
                            {dept.departmentName}
                          </span>
                          <span className="font-mono text-muted-foreground">
                            {dept.alumniCount} orang
                            {dept.averageScore != null ? ` · Rerata ${dept.averageScore}` : ''}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Calendar className="size-4 text-primary" />
                    Sebaran per Tahun &amp; Kantor PLN
                  </CardTitle>
                  <CardDescription>
                    Ringkasan akumulasi alumni lintas tahun dan unit penempatan
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Per Tahun Selesai
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {byYear.map((yr) => (
                        <div
                          key={yr.year}
                          className="rounded-lg border bg-muted/30 px-3 py-2 text-xs"
                        >
                          <p className="font-bold text-foreground">{yr.year}</p>
                          <p className="text-muted-foreground">
                            {yr.alumniCount} alumni ({yr.archivedCount} arsip)
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2 border-t pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Per Lokasi Kantor
                    </p>
                    <div className="space-y-1.5 text-xs">
                      {byOffice.map((off) => (
                        <div
                          key={off.officeLocationId}
                          className="flex items-center justify-between gap-2 rounded-md bg-muted/20 px-2.5 py-1.5"
                        >
                          <span className="font-medium text-foreground">{off.officeName}</span>
                          <Badge variant="outline" className="font-mono">
                            {off.alumniCount} orang
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="alumni" className="space-y-4">
          {state.isAlumniPending ? (
            <Card>
              <TableLoader label="Memuat daftar resume alumni magang..." />
            </Card>
          ) : state.isAlumniError ? (
            <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/5 p-5 text-destructive">
              <div className="flex items-start gap-2.5 text-sm">
                <AlertCircle className="mt-0.5 size-5 shrink-0" />
                <div>
                  <h4 className="font-semibold">Gagal memuat resume alumni</h4>
                  <p className="text-xs opacity-90">
                    {state.alumniErrorMessage ?? 'Terjadi kesalahan saat mengambil data.'}
                  </p>
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={actions.onRetry}>
                <RotateCcw className="mr-1.5 size-3.5" />
                Coba Lagi
              </Button>
            </Card>
          ) : (
            <ResponsiveDataView
              rows={state.alumni}
              rowKey={(row) => row.internshipId}
              tableBreakpoint="wide"
              compactHeader={{
                title: 'Daftar Resume Alumni',
                description: `${state.totalItems} resume tercatat`,
              }}
              emptyState={{
                icon: Archive,
                title: 'Tidak Ada Resume Alumni',
                message: hasActiveFilters
                  ? 'Tidak ada alumni yang cocok dengan filter pencarian Anda.'
                  : 'Belum ada peserta magang berstatus selesai atau arsip.',
              }}
              desktop={
                <DataTableCard
                  title="Daftar Resume Alumni Magang"
                  description={`Menampilkan ${state.totalItems} peserta (tanpa log absensi harian)`}
                  columns={[
                    { label: 'Peserta & NIM' },
                    { label: 'Asal Kampus & Prodi' },
                    { label: 'Periode & Durasi' },
                    { label: 'Mentor & Bidang' },
                    { label: 'Nilai & Kehadiran' },
                    { label: 'Status' },
                    { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
                  ]}
                  isEmpty={state.alumni.length === 0}
                  emptyIcon={Archive}
                  emptyMessage="Tidak ada resume alumni."
                >
                  {state.alumni.map((row) => {
                    const canManualArchive =
                      row.status !== 'ARCHIVED' &&
                      (!row.evaluation || row.evaluation.status === 'FINAL');
                    return (
                      <tr
                        key={row.internshipId}
                        className="border-b transition-colors last:border-0 hover:bg-muted/30"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex min-w-0 flex-col">
                            <span className="font-semibold text-foreground break-words">
                              {row.intern.fullName}
                            </span>
                            <span className="font-mono text-xs text-muted-foreground break-all">
                              {row.intern.studentNumber} · {row.intern.email}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col text-xs">
                            <span className="font-medium text-foreground break-words">
                              {row.institution.name}
                            </span>
                            <span className="text-muted-foreground">{row.major.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col text-xs whitespace-nowrap">
                            <span className="font-medium text-foreground">
                              {formatShortDateId(row.period.startDate)} -{' '}
                              {formatShortDateId(row.period.endDate)}
                            </span>
                            <span className="text-muted-foreground">
                              {formatInternshipDuration(
                                row.period.startDate,
                                row.period.endDate,
                                row.period.durationDays,
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col text-xs">
                            <span className="font-medium text-foreground">
                              {row.mentor.supervisorName}
                            </span>
                            <span className="text-muted-foreground">
                              {row.placement.departmentName}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col gap-1">
                            {row.evaluation?.finalScore != null ? (
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className="font-mono text-xs font-bold">
                                  {row.evaluation.finalScore.toFixed(1)}
                                </Badge>
                                <Badge
                                  variant="default"
                                  className={getGradeBadgeClass(row.evaluation.grade)}
                                >
                                  {row.evaluation.grade ?? '-'}
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Belum dinilai</span>
                            )}
                            <span className="text-[11px] text-muted-foreground">
                              Hadir: {row.attendanceSummary.attendanceRatePercent}% (
                              {row.attendanceSummary.presentCount + row.attendanceSummary.lateCount}
                              /{row.attendanceSummary.totalWorkdays} hr)
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedResume(row)}
                              className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
                            >
                              <Eye className="size-3.5" />
                              Detail
                            </Button>
                            {canManualArchive && (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={state.isRunningArchive}
                                onClick={() => void actions.onRunArchiveBatch(row.internshipId)}
                                className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
                              >
                                <Archive className="size-3.5" />
                                Arsipkan
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </DataTableCard>
              }
              renderCard={(row) => {
                const canManualArchive =
                  row.status !== 'ARCHIVED' &&
                  (!row.evaluation || row.evaluation.status === 'FINAL');
                return (
                  <DataCard
                    title={row.intern.fullName}
                    subtitle={`${row.institution.name} (${row.major.name})`}
                    badge={<StatusBadge status={row.status} />}
                    fields={[
                      {
                        label: 'Periode & Durasi',
                        value: `${formatShortDateId(row.period.startDate)} s.d. ${formatShortDateId(row.period.endDate)} · ${formatInternshipDuration(row.period.startDate, row.period.endDate, row.period.durationDays)}`,
                      },
                      {
                        label: 'Mentor & Bidang',
                        value: `${row.mentor.supervisorName} · ${row.placement.departmentName}`,
                      },
                      {
                        label: 'Nilai Akhir',
                        value:
                          row.evaluation?.finalScore != null
                            ? `${row.evaluation.finalScore.toFixed(1)} (Grade ${row.evaluation.grade ?? '-'})`
                            : '-',
                      },
                      {
                        label: 'Ringkasan Kehadiran',
                        value: `${row.attendanceSummary.attendanceRatePercent}% (${row.attendanceSummary.presentCount + row.attendanceSummary.lateCount}/${row.attendanceSummary.totalWorkdays} hari kerja)`,
                      },
                    ]}
                    primaryAction={
                      <div className="flex w-full gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedResume(row)}
                          className="min-h-9 flex-1 gap-1.5 pointer-coarse:min-h-11"
                        >
                          <Eye className="size-3.5" />
                          Detail Resume
                        </Button>
                        {canManualArchive && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={state.isRunningArchive}
                            onClick={() => void actions.onRunArchiveBatch(row.internshipId)}
                            className="min-h-9 flex-1 gap-1.5 pointer-coarse:min-h-11"
                          >
                            <Archive className="size-3.5" />
                            Arsipkan
                          </Button>
                        )}
                      </div>
                    }
                  />
                );
              }}
              pagination={
                state.totalPages > 1 ? (
                  <TablePagination
                    page={state.page}
                    totalPages={state.totalPages}
                    description={`Menampilkan ${rangeStart}-${rangeEnd} dari ${state.totalItems} alumni`}
                    onPageChange={actions.onPageChange}
                  />
                ) : undefined
              }
            />
          )}
        </TabsContent>
      </Tabs>

      {/* Dialog Detail Resume Alumni */}
      <Dialog open={Boolean(selectedResume)} onOpenChange={() => setSelectedResume(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[600px]">
          {selectedResume && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <GraduationCap className="size-5 text-primary" />
                  <span>Resume Alumni Magang</span>
                </DialogTitle>
                <DialogDescription>
                  Ringkasan data terstruktur tanpa log absensi rinci dan berkas lampiran lama.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl border bg-muted/30 p-3.5">
                  <div>
                    <p className="text-base font-bold text-foreground">
                      {selectedResume.intern.fullName}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground break-all">
                      {selectedResume.intern.studentNumber} · {selectedResume.intern.email}
                    </p>
                  </div>
                  <StatusBadge status={selectedResume.status} />
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Asal Kampus / Sekolah</p>
                    <p className="font-semibold text-foreground">
                      {selectedResume.institution.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{selectedResume.major.name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Unit &amp; Bidang</p>
                    <p className="font-semibold text-foreground">
                      {selectedResume.placement.officeName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {selectedResume.placement.departmentName}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Periode &amp; Lama Magang</p>
                    <p className="font-semibold text-foreground">
                      {formatShortDateId(selectedResume.period.startDate)} s.d.{' '}
                      {formatShortDateId(selectedResume.period.endDate)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatInternshipDuration(
                        selectedResume.period.startDate,
                        selectedResume.period.endDate,
                        selectedResume.period.durationDays,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Mentor Pembimbing</p>
                    <p className="flex items-center gap-1.5 font-semibold text-foreground">
                      <UserCheck className="size-3.5 text-primary" />
                      {selectedResume.mentor.supervisorName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Kehadiran: {selectedResume.attendanceSummary.attendanceRatePercent}% (
                      {selectedResume.attendanceSummary.presentCount} tepat waktu,{' '}
                      {selectedResume.attendanceSummary.lateCount} terlambat,{' '}
                      {selectedResume.attendanceSummary.absentCount} absen)
                    </p>
                  </div>
                </div>

                {selectedResume.evaluation && (
                  <div className="space-y-2.5 rounded-xl border p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Nilai Akhir Evaluasi Mentor
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge className="font-mono font-bold">
                          {selectedResume.evaluation.finalScore?.toFixed(1) ?? '-'} / 100
                        </Badge>
                        <Badge
                          variant="default"
                          className={getGradeBadgeClass(selectedResume.evaluation.grade)}
                        >
                          Grade {selectedResume.evaluation.grade ?? '-'} (
                          {selectedResume.evaluation.gradePredicate})
                        </Badge>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                      {ASPECT_LABELS.map((item) => {
                        const val = selectedResume.evaluation?.[item.key];
                        return (
                          <div
                            key={item.key}
                            className="flex items-center justify-between rounded-md bg-muted/40 px-2.5 py-1.5 text-xs"
                          >
                            <span className="text-muted-foreground">{item.label}</span>
                            <span className="font-mono font-bold text-foreground">
                              {typeof val === 'number' ? val.toFixed(1) : '-'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {selectedResume.certificate?.certificateNumber && (
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        Sertifikat QR Elektronik
                      </p>
                      <p className="font-mono text-xs font-bold break-all text-foreground">
                        {selectedResume.certificate.certificateNumber}
                        {selectedResume.certificate.verificationToken
                          ? ` · ${selectedResume.certificate.verificationToken}`
                          : ''}
                      </p>
                    </div>
                    {selectedResume.certificate.verificationToken && (
                      <Button asChild size="sm" variant="outline" className="min-h-9">
                        <Link
                          href={buildPublicVerifyPath(
                            selectedResume.certificate.verificationToken,
                            '/hr_admin/archives',
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Verifikasi QR <ExternalLink className="ml-1.5 size-3.5" />
                        </Link>
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedResume(null)}
                  className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
                >
                  Tutup
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Preview & Eksekusi Auto-Archive 60 Hari */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Archive className="size-5 text-primary" />
              <span>Jalankan Arsip Alumni Otomatis (Inaktif &gt;= 60 Hari)</span>
            </DialogTitle>
            <DialogDescription>
              Memindahkan alumni yang sudah selesai magang dan tidak membuka aplikasi selama minimal
              60 hari ke Mode Arsip (Baca-Saja), menghapus data absensi harian &amp; lampiran berkas
              lama di R2, serta menyimpan resume ringkasnya.
            </DialogDescription>
          </DialogHeader>

          {state.isPreviewPending ? (
            <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span>Memeriksa kandidat alumni yang memenuhi kriteria...</span>
            </div>
          ) : state.preview ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border bg-muted/30 p-2.5">
                  <p className="text-[11px] text-muted-foreground">Total Inaktif &gt;=60h</p>
                  <p className="font-mono text-lg font-bold">{state.preview.eligibleCount}</p>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Siap Diarsipkan
                  </p>
                  <p className="font-mono text-lg font-bold text-foreground">
                    {state.preview.readyCount}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">Tertahan Nilai</p>
                  <p className="font-mono text-lg font-bold text-foreground">
                    {state.preview.skippedPendingEvaluationCount}
                  </p>
                </div>
              </div>

              {state.preview.candidates.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  Tidak ada peserta selesai magang yang mencapai batas inaktif 60 hari saat ini.
                </p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border p-2.5">
                  {state.preview.candidates.map((cand) => (
                    <div
                      key={cand.internshipId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{cand.fullName}</p>
                        <p className="text-muted-foreground">
                          {cand.institutionName} · {cand.daysInactive} hari tidak aktif ·{' '}
                          {cand.attendanceRowsCount} absensi, {cand.attachmentFilesCount} berkas
                        </p>
                      </div>
                      <Badge
                        variant={cand.eligibleReason === 'READY' ? 'default' : 'outline'}
                        className={
                          cand.eligibleReason === 'READY'
                            ? 'bg-emerald-600 text-white dark:bg-emerald-700'
                            : 'border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300'
                        }
                      >
                        {cand.eligibleReason === 'READY' ? 'Siap Arsip' : 'Evaluasi Belum Final'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreviewOpen(false)}
              className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
            >
              Tutup
            </Button>
            <Button
              type="button"
              onClick={() => void handleConfirmBatchRun()}
              disabled={
                state.isPreviewPending ||
                state.isRunningArchive ||
                (state.preview?.readyCount ?? 0) === 0
              }
              className="min-h-10 w-full gap-2 sm:w-auto pointer-coarse:min-h-11"
            >
              {state.isRunningArchive ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Play className="size-4" />
              )}
              Arsipkan {state.preview?.readyCount ?? 0} Alumni Siap
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfigurasi Ekspor Excel Alumni */}
      <FilteredExcelExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        title="Ekspor Rekap & Arsip Alumni (.xlsx)"
        description="Pilih cakupan status dan filter data alumni sebelum mengunduh berkas Excel (2 lembar: Resume Alumni & Rekap Kampus)."
        activeScopeSummary={exportScopeChips}
        isExporting={state.isExporting}
        onConfirmExport={handleConfirmExport}
        quickPresets={[
          {
            id: 'archived-only',
            label: 'Khusus Sudah Diarsipkan',
            active: exportFilters.status === 'ARCHIVED',
            onSelect: () => setExportFilters((prev) => ({ ...prev, status: 'ARCHIVED' })),
          },
          {
            id: 'all-finished',
            label: 'Semua Alumni',
            active: (exportFilters.status ?? 'ALL_FINISHED') === 'ALL_FINISHED',
            onSelect: () => setExportFilters((prev) => ({ ...prev, status: 'ALL_FINISHED' })),
          },
          {
            id: 'eligible-cron',
            label: 'Siap Arsip (>=60h)',
            active: exportFilters.status === 'ELIGIBLE_CRON',
            onSelect: () => setExportFilters((prev) => ({ ...prev, status: 'ELIGIBLE_CRON' })),
          },
        ]}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="export-archive-status"
              className="text-xs font-medium text-muted-foreground"
            >
              Status Alumni
            </label>
            <Select
              value={exportFilters.status ?? 'ALL_FINISHED'}
              onValueChange={(val) =>
                setExportFilters((prev) => ({ ...prev, status: val as ArchiveStatusFilter }))
              }
            >
              <SelectTrigger id="export-archive-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ARCHIVE_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="export-archive-year"
              className="text-xs font-medium text-muted-foreground"
            >
              Tahun Selesai / Magang
            </label>
            <Select
              value={exportFilters.year ? String(exportFilters.year) : 'ALL'}
              onValueChange={(val) =>
                setExportFilters((prev) => ({
                  ...prev,
                  year: val === 'ALL' ? undefined : Number(val),
                }))
              }
            >
              <SelectTrigger id="export-archive-year" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Tahun</SelectItem>
                {yearOptions.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    Tahun {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="export-archive-office"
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
              <SelectTrigger id="export-archive-office" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Kantor PLN</SelectItem>
                {state.offices.map((office) => (
                  <SelectItem key={office.id} value={office.id}>
                    {office.name ?? '-'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="export-archive-dept"
              className="text-xs font-medium text-muted-foreground"
            >
              Bidang / Departemen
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
              <SelectTrigger id="export-archive-dept" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Bidang / Departemen</SelectItem>
                {state.departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name ?? dept.code ?? '-'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </FilteredExcelExportDialog>
    </section>
  );
}
