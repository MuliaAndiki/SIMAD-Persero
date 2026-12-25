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
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import {
  IotAttendanceAction,
  type IotAttendanceLogDto,
  IotAttendanceResult,
  type IotDeviceDto,
  type IotReliabilitySummary,
} from '@/types/api/iot.types';
import { getIotActionLabel, getIotReasonLabel, getIotResultMeta } from '@/utils/iot-labels';
import { formatDateTime } from '@/utils/string.format';
import { Activity, AlertCircle, Loader2, RotateCcw, ScrollText, Search } from 'lucide-react';

export interface IotLogsTabProps {
  logs: IotAttendanceLogDto[];
  summary: IotReliabilitySummary | null;
  devices: IotDeviceDto[];
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  search: string;
  deviceFilter: string;
  actionFilter: string;
  resultFilter: string;
  startDate: string;
  endDate: string;
  page: number;
  totalPages: number;
  totalItems: number;
  onSearchChange: (value: string) => void;
  onDeviceFilterChange: (value: string) => void;
  onActionFilterChange: (value: string) => void;
  onResultFilterChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onRefresh: () => void;
}

/**
 * Tab Log Aktivitas & Keandalan IoT:
 * Menyajikan metrik evaluasi Tabel 3.8 Skripsi langsung dari meta.summary API
 * (total percobaan, jumlah berhasil, rasio keberhasilan %, dan rata-rata latensi ms)
 * beserta log riwayat tap RFID secara kronologis.
 */
export function IotLogsTab({
  logs,
  summary,
  devices,
  isPending,
  isFetching,
  isError,
  errorMessage,
  search,
  deviceFilter,
  actionFilter,
  resultFilter,
  startDate,
  endDate,
  page,
  totalPages,
  totalItems,
  onSearchChange,
  onDeviceFilterChange,
  onActionFilterChange,
  onResultFilterChange,
  onStartDateChange,
  onEndDateChange,
  onPageChange,
  onResetFilters,
  onRetry,
  onRefresh,
}: IotLogsTabProps) {
  const hasFilters = Boolean(
    search || deviceFilter || actionFilter || resultFilter || startDate || endDate,
  );

  if (isPending && logs.length === 0) {
    return (
      <Card className="p-0">
        <TableLoader label="Memuat log aktivitas & keandalan IoT..." />
      </Card>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-semibold">Gagal memuat log presensi IoT</p>
            <p className="break-words opacity-90">
              {errorMessage || 'Periksa koneksi Anda lalu coba lagi.'}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
        >
          <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
          Coba Lagi
        </Button>
      </div>
    );
  }

  const columns = [
    { label: 'Waktu (WIB)' },
    { label: 'Perangkat & Unit' },
    { label: 'UID Kartu' },
    { label: 'Peserta' },
    { label: 'Aksi' },
    { label: 'Hasil & Alasan' },
    { label: 'Latensi', className: 'px-4 py-3 text-right font-medium' },
  ];

  const emptyMessage = hasFilters
    ? 'Tidak ditemukan log tap RFID untuk kombinasi filter yang dipilih.'
    : 'Belum ada riwayat tap kartu RFID yang tercatat pada rentang data ini.';

  const failedTotal = (summary?.rejectedCount ?? 0) + (summary?.errorCount ?? 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Metrik Keandalan Tabel 3.8 Skripsi (hanya angka nyata dari meta.summary backend) */}
      {summary ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Card className="flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs">
            <span className="text-xs font-medium text-muted-foreground">Total Tap Tercatat</span>
            <span className="font-mono text-xl font-bold text-foreground tabular-nums">
              {summary.total}
            </span>
          </Card>
          <Card className="flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs">
            <span className="text-xs font-medium text-muted-foreground">Tap Berhasil</span>
            <span className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {summary.successCount} (
              {summary.total > 0 ? `${summary.successRatePct.toFixed(1)}%` : '0%'})
            </span>
          </Card>
          <Card className="flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs">
            <span className="text-xs font-medium text-muted-foreground">Ditolak / Gangguan</span>
            <span className="font-mono text-xl font-bold text-foreground tabular-nums">
              {failedTotal}
            </span>
          </Card>
          <Card className="flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs">
            <span className="text-xs font-medium text-muted-foreground">Rata-rata Latensi API</span>
            <span className="font-mono text-xl font-bold text-foreground tabular-nums">
              {summary.total > 0 ? `${Math.round(summary.avgResponseTimeMs)} ms` : '-'}
            </span>
          </Card>
        </div>
      ) : null}

      {/* Filter Log */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 @wide/main:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari UID kartu, nama peserta, pesan..."
              aria-label="Cari log IoT"
              className="h-9 pointer-coarse:h-11 pr-9 pl-9 text-base md:text-sm"
            />
            {isFetching ? (
              <Loader2
                className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary"
                aria-hidden="true"
              />
            ) : null}
          </div>

          <Select
            value={deviceFilter || '__all__'}
            onValueChange={(v) => onDeviceFilterChange(v === '__all__' ? '' : v)}
          >
            <SelectTrigger
              aria-label="Filter perangkat log"
              className="h-9 pointer-coarse:h-11 w-full"
            >
              <SelectValue placeholder="Semua Perangkat" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Semua Perangkat</SelectItem>
              {devices.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={resultFilter || '__all__'}
            onValueChange={(v) => onResultFilterChange(v === '__all__' ? '' : v)}
          >
            <SelectTrigger aria-label="Filter hasil tap" className="h-9 pointer-coarse:h-11 w-full">
              <SelectValue placeholder="Semua Hasil" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Semua Hasil</SelectItem>
              <SelectItem value={IotAttendanceResult.SUCCESS}>Berhasil</SelectItem>
              <SelectItem value={IotAttendanceResult.REJECTED}>Ditolak</SelectItem>
              <SelectItem value={IotAttendanceResult.ERROR}>Gangguan</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={actionFilter || '__all__'}
            onValueChange={(v) => onActionFilterChange(v === '__all__' ? '' : v)}
          >
            <SelectTrigger aria-label="Filter aksi tap" className="h-9 pointer-coarse:h-11 w-full">
              <SelectValue placeholder="Semua Aksi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Semua Aksi</SelectItem>
              <SelectItem value={IotAttendanceAction.CHECK_IN}>Absen Masuk</SelectItem>
              <SelectItem value={IotAttendanceAction.CHECK_OUT}>Absen Pulang</SelectItem>
              <SelectItem value={IotAttendanceAction.ENROLL_SCAN}>Pindai Kartu</SelectItem>
              <SelectItem value={IotAttendanceAction.REJECTED}>Ditolak</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isFetching}
              className="min-h-9 pointer-coarse:min-h-11 flex-1 gap-1.5"
            >
              <Activity className="size-3.5" aria-hidden="true" />
              <span>Muat Ulang</span>
            </Button>
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onResetFilters}
                aria-label="Reset filter log"
                className="min-h-9 pointer-coarse:min-h-11"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-muted-foreground">Rentang Tanggal:</span>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            aria-label="Tanggal mulai"
            className="h-9 pointer-coarse:h-11 w-40"
          />
          <span className="text-muted-foreground">s.d.</span>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            aria-label="Tanggal selesai"
            className="h-9 pointer-coarse:h-11 w-40"
          />
        </div>
      </div>

      {/* Tabel & Kartu Log */}
      <ResponsiveDataView
        rows={logs}
        rowKey={(row) => row.id}
        tableBreakpoint="wide"
        compactHeader={{
          title: 'Log Tap Presensi IoT',
          description: `Menampilkan ${logs.length} dari ${totalItems} catatan tap`,
        }}
        emptyState={{
          icon: ScrollText,
          title: 'Belum ada log tap RFID',
          message: emptyMessage,
          action: hasFilters ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onResetFilters}
              className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset Filter
            </Button>
          ) : undefined,
        }}
        desktop={
          <DataTableCard
            title="Log Tap Presensi & Keandalan IoT"
            description="Catatan audit seluruh permintaan reader RFID ke Attendance Engine SIMAD."
            columns={columns}
            isEmpty={logs.length === 0}
            emptyIcon={ScrollText}
            emptyTitle="Belum ada log tap RFID"
            emptyMessage={emptyMessage}
            emptyAction={
              hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetFilters}
                  className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Reset Filter
                </Button>
              ) : undefined
            }
          >
            {logs.map((log) => {
              const resMeta = getIotResultMeta(log.result);
              const internUser = log.internship?.internProfile?.user;

              return (
                <tr key={log.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap text-foreground">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-foreground">
                        {log.device?.name ?? log.deviceCodeRaw ?? '-'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {log.device?.officeLocation?.name ?? '-'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
                      {log.scannedUid || log.rfidCard?.uid || '-'}
                    </code>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-foreground">
                    {internUser ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{internUser.fullName}</span>
                        <span className="text-xs text-muted-foreground">
                          {log.internship?.internProfile?.studentNumber}
                        </span>
                      </div>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-foreground">
                    {getIotActionLabel(log.action)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-1">
                      <Badge variant="outline" className={`w-fit ${resMeta.toneClass}`}>
                        {resMeta.label}
                      </Badge>
                      <span className="max-w-xs text-xs text-muted-foreground">
                        {log.message || getIotReasonLabel(log.reasonCode)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-foreground tabular-nums">
                    {log.responseTimeMs != null ? `${log.responseTimeMs} ms` : '-'}
                  </td>
                </tr>
              );
            })}
          </DataTableCard>
        }
        renderCard={(log) => {
          const resMeta = getIotResultMeta(log.result);
          const internUser = log.internship?.internProfile?.user;

          return (
            <DataCard
              title={
                <span className="font-mono">
                  {log.scannedUid || log.rfidCard?.uid || 'UID Tidak Terbaca'}
                </span>
              }
              subtitle={formatDateTime(log.createdAt)}
              badge={
                <Badge variant="outline" className={resMeta.toneClass}>
                  {resMeta.label}
                </Badge>
              }
              fields={[
                {
                  label: 'Perangkat',
                  value: log.device?.name ?? log.deviceCodeRaw ?? '-',
                },
                {
                  label: 'Aksi / Latensi',
                  value: `${getIotActionLabel(log.action)} (${
                    log.responseTimeMs != null ? `${log.responseTimeMs} ms` : '-'
                  })`,
                },
                {
                  label: 'Peserta',
                  value: internUser?.fullName ?? '-',
                },
                {
                  label: 'Keterangan',
                  value: log.message || getIotReasonLabel(log.reasonCode),
                  spanFull: true,
                },
              ]}
            />
          );
        }}
        pagination={
          totalPages > 1 ? (
            <TablePagination
              page={page}
              totalPages={totalPages}
              description={
                <span>
                  Halaman <strong className="text-foreground">{page}</strong> dari {totalPages} (
                  {totalItems} log)
                </span>
              }
              onPageChange={onPageChange}
            />
          ) : undefined
        }
      />
    </div>
  );
}
