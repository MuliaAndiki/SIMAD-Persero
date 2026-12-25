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
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import { type IotDeviceDto, IotDeviceMode, IotProvisioningStatus } from '@/types/api/iot.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { getDeviceModeMeta, getProvisioningMeta, isDeviceOnline } from '@/utils/iot-labels';
import { formatDateTime } from '@/utils/string.format';
import {
  AlertCircle,
  Cpu,
  Edit3,
  KeyRound,
  Loader2,
  Plus,
  Radio,
  RotateCcw,
  ScanLine,
  Search,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';

export interface IotDevicesTabProps {
  roleScope: 'hr_admin' | 'receptionist';
  devices: IotDeviceDto[];
  offices: OfficeResponse[];
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  search: string;
  officeFilter: string;
  statusFilter: string;
  page: number;
  totalPages: number;
  totalItems: number;
  onSearchChange: (value: string) => void;
  onOfficeFilterChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onOpenCreate: () => void;
  onOpenClaim: (device?: IotDeviceDto) => void;
  onOpenEdit: (device: IotDeviceDto) => void;
  onToggleMode: (device: IotDeviceDto) => void;
  onRotateKey: (device: IotDeviceDto) => void;
  onDelete: (device: IotDeviceDto) => void;
}

/**
 * Tab Perangkat IoT: daftar perangkat pembaca RFID, status koneksi heartbeat,
 * klaim perangkat PENDING (Gambar 3.8A), manajemen API Key (HR Admin),
 * serta pengalihan mode Presensi <-> Pendaftaran Kartu (HR Admin & Resepsionis).
 */
export function IotDevicesTab({
  roleScope,
  devices,
  offices,
  isPending,
  isFetching,
  isError,
  errorMessage,
  search,
  officeFilter,
  statusFilter,
  page,
  totalPages,
  totalItems,
  onSearchChange,
  onOfficeFilterChange,
  onStatusFilterChange,
  onPageChange,
  onResetFilters,
  onRetry,
  onOpenCreate,
  onOpenClaim,
  onOpenEdit,
  onToggleMode,
  onRotateKey,
  onDelete,
}: IotDevicesTabProps) {
  const isHrAdmin = roleScope === 'hr_admin';
  const onlineCount = devices.filter((d) => isDeviceOnline(d)).length;
  const pendingClaimCount = devices.filter(
    (d) => d.provisioningStatus === IotProvisioningStatus.PENDING,
  ).length;
  const hasFilters = Boolean(search || officeFilter || statusFilter);

  const buildRowActions = (device: IotDeviceDto): RowActionItem[] => {
    const isPendingProvisioning = device.provisioningStatus === IotProvisioningStatus.PENDING;
    const isEnrollment = device.mode === IotDeviceMode.ENROLLMENT;

    const actions: RowActionItem[] = [
      {
        key: 'claim',
        label: 'Klaim Perangkat',
        icon: Radio,
        hidden: !isHrAdmin || !isPendingProvisioning,
        onSelect: () => onOpenClaim(device),
      },
      {
        key: 'toggle-mode',
        label: isEnrollment ? 'Kembalikan Mode Presensi' : 'Aktifkan Mode Pindai Kartu',
        icon: ScanLine,
        hidden: isPendingProvisioning || !device.isActive,
        onSelect: () => onToggleMode(device),
      },
      {
        key: 'edit',
        label: 'Ubah Perangkat',
        icon: Edit3,
        hidden: !isHrAdmin,
        onSelect: () => onOpenEdit(device),
      },
      {
        key: 'rotate-key',
        label: 'Rotasi API Key',
        icon: KeyRound,
        hidden: !isHrAdmin || isPendingProvisioning,
        onSelect: () => onRotateKey(device),
      },
      {
        key: 'delete',
        label: 'Hapus Perangkat',
        icon: Trash2,
        variant: 'destructive',
        hidden: !isHrAdmin,
        onSelect: () => onDelete(device),
      },
    ];
    return actions;
  };

  if (isPending && devices.length === 0) {
    return (
      <Card className="p-0">
        <TableLoader label="Memuat daftar perangkat IoT..." />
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
            <p className="font-semibold">Gagal memuat perangkat IoT</p>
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
    { label: 'Perangkat Reader' },
    { label: 'Unit Kantor' },
    { label: 'Koneksi & Terakhir Aktif' },
    { label: 'Mode Operasi' },
    { label: 'Status Klaim' },
    { label: 'Kunci API' },
    { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
  ];

  const emptyMessage = hasFilters
    ? 'Tidak ada perangkat yang cocok dengan filter pencarian Anda.'
    : isHrAdmin
      ? 'Belum ada perangkat IoT terdaftar. Klaim alat yang sedang menyala atau daftarkan perangkat baru.'
      : 'Belum ada perangkat reader RFID yang ditugaskan ke kantor unit Anda.';

  const emptyAction = hasFilters ? (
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
  ) : isHrAdmin ? (
    <Button
      type="button"
      size="sm"
      onClick={onOpenCreate}
      className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
    >
      <Plus className="size-4" aria-hidden="true" />
      Tambah Perangkat Manual
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-4">
      {/* Strip status faktual (hanya muncul bila ada perangkat terdata) */}
      {totalItems > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Card className="flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs">
            <span className="text-xs font-medium text-muted-foreground">Total Perangkat</span>
            <span className="font-mono text-xl font-bold text-foreground tabular-nums">
              {totalItems}
            </span>
          </Card>
          <Card className="flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs">
            <span className="text-xs font-medium text-muted-foreground">Online Saat Ini</span>
            <span className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {onlineCount}
            </span>
          </Card>
          {isHrAdmin ? (
            <Card className="col-span-2 flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs sm:col-span-1">
              <span className="text-xs font-medium text-muted-foreground">Menunggu Klaim</span>
              <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                {pendingClaimCount}
              </span>
            </Card>
          ) : (
            <Card className="col-span-2 flex flex-col gap-0.5 border-border/80 p-3 shadow-2xs sm:col-span-1">
              <span className="text-xs font-medium text-muted-foreground">Mode Pindai Kartu</span>
              <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                {devices.filter((d) => d.mode === IotDeviceMode.ENROLLMENT).length}
              </span>
            </Card>
          )}
        </div>
      ) : null}

      {/* Toolbar Pencarian, Filter & Aksi Utama */}
      <div className="flex flex-col gap-2.5 rounded-xl border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari nama, kode alat, chip ID..."
              aria-label="Cari perangkat IoT"
              className="h-9 pointer-coarse:h-11 pr-9 pl-9 text-base md:text-sm"
            />
            {isFetching ? (
              <Loader2
                className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary"
                aria-hidden="true"
              />
            ) : null}
          </div>

          {isHrAdmin ? (
            <>
              <Select
                value={officeFilter || '__all__'}
                onValueChange={(v) => onOfficeFilterChange(v === '__all__' ? '' : v)}
              >
                <SelectTrigger
                  aria-label="Filter unit kantor"
                  className="h-9 pointer-coarse:h-11 w-full sm:w-48"
                >
                  <SelectValue placeholder="Semua Kantor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua Kantor</SelectItem>
                  {offices.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={statusFilter || '__all__'}
                onValueChange={(v) => onStatusFilterChange(v === '__all__' ? '' : v)}
              >
                <SelectTrigger
                  aria-label="Filter status klaim"
                  className="h-9 pointer-coarse:h-11 w-full sm:w-44"
                >
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Semua Status</SelectItem>
                  <SelectItem value={IotProvisioningStatus.CLAIMED}>Terdaftar</SelectItem>
                  <SelectItem value={IotProvisioningStatus.PENDING}>Menunggu Klaim</SelectItem>
                  <SelectItem value={IotProvisioningStatus.REVOKED}>Dicabut</SelectItem>
                </SelectContent>
              </Select>
            </>
          ) : null}
        </div>

        {isHrAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            {pendingClaimCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenClaim()}
                className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
              >
                <Radio className="size-4 text-primary" aria-hidden="true" />
                <span>Klaim Alat ({pendingClaimCount})</span>
              </Button>
            ) : null}
            <Button
              type="button"
              onClick={onOpenCreate}
              className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Tambah Perangkat</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Tabel Desktop + Kartu Mobile/Tablet */}
      <ResponsiveDataView
        rows={devices}
        rowKey={(row) => row.id}
        tableBreakpoint="wide"
        compactHeader={{
          title: 'Daftar Perangkat IoT RFID',
          description: `Menampilkan ${devices.length} perangkat`,
        }}
        emptyState={{
          icon: Cpu,
          title: 'Belum ada perangkat IoT',
          message: emptyMessage,
          action: emptyAction,
        }}
        desktop={
          <DataTableCard
            title="Daftar Perangkat IoT RFID"
            description="Pantau konektivitas heartbeat, mode operasi, dan otorisasi kunci perangkat."
            columns={columns}
            isEmpty={devices.length === 0}
            emptyIcon={Cpu}
            emptyTitle="Belum ada perangkat IoT"
            emptyMessage={emptyMessage}
            emptyAction={emptyAction}
          >
            {devices.map((device) => {
              const online = isDeviceOnline(device);
              const modeMeta = getDeviceModeMeta(device.mode);
              const provMeta = getProvisioningMeta(device.provisioningStatus);
              const rowActions = buildRowActions(device);

              return (
                <tr key={device.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-foreground">{device.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {device.deviceCode || device.chipId || '-'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-foreground">
                    {device.officeLocation?.name ?? '-'}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-1">
                      <Badge
                        variant="outline"
                        className={
                          online
                            ? 'w-fit gap-1 border-emerald-700 bg-emerald-700 text-white'
                            : 'w-fit gap-1 border-border bg-muted text-foreground'
                        }
                      >
                        {online ? (
                          <Wifi className="size-3" aria-hidden="true" />
                        ) : (
                          <WifiOff className="size-3" aria-hidden="true" />
                        )}
                        <span>{online ? 'Online' : 'Offline'}</span>
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {device.lastSeenAt ? formatDateTime(device.lastSeenAt) : 'Belum terhubung'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant="outline" className={modeMeta.toneClass}>
                      {modeMeta.label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-1">
                      <Badge variant="outline" className={provMeta.toneClass}>
                        {provMeta.label}
                      </Badge>
                      {!device.isActive ? (
                        <span className="text-[11px] font-medium text-destructive">
                          Dinonaktifkan
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <code className="font-mono text-xs text-foreground">
                      {device.apiKeyPrefix ? `${device.apiKeyPrefix}***` : '-'}
                    </code>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <RowActionsMenu items={rowActions} label="Aksi perangkat" />
                  </td>
                </tr>
              );
            })}
          </DataTableCard>
        }
        renderCard={(device) => {
          const online = isDeviceOnline(device);
          const modeMeta = getDeviceModeMeta(device.mode);
          const provMeta = getProvisioningMeta(device.provisioningStatus);

          return (
            <DataCard
              title={device.name}
              subtitle={device.deviceCode || device.chipId || '-'}
              badge={
                <Badge
                  variant="outline"
                  className={
                    online
                      ? 'gap-1 border-emerald-700 bg-emerald-700 text-white'
                      : 'gap-1 border-border bg-muted text-foreground'
                  }
                >
                  {online ? (
                    <Wifi className="size-3" aria-hidden="true" />
                  ) : (
                    <WifiOff className="size-3" aria-hidden="true" />
                  )}
                  <span>{online ? 'Online' : 'Offline'}</span>
                </Badge>
              }
              fields={[
                { label: 'Unit Kantor', value: device.officeLocation?.name ?? '-' },
                {
                  label: 'Mode',
                  value: (
                    <Badge variant="outline" className={modeMeta.toneClass}>
                      {modeMeta.label}
                    </Badge>
                  ),
                },
                {
                  label: 'Status Klaim',
                  value: (
                    <Badge variant="outline" className={provMeta.toneClass}>
                      {provMeta.label}
                    </Badge>
                  ),
                },
                {
                  label: 'Terakhir Aktif',
                  value: device.lastSeenAt ? formatDateTime(device.lastSeenAt) : 'Belum terhubung',
                },
              ]}
              menuItems={buildRowActions(device)}
              menuLabel="Aksi perangkat"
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
                  {totalItems} perangkat)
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
