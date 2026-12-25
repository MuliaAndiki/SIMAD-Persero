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
import { type RfidCardDto, RfidCardStatus } from '@/types/api/iot.types';
import type { OfficeResponse } from '@/types/api/office.types';
import { getCardStatusMeta } from '@/utils/iot-labels';
import { formatDateTime } from '@/utils/string.format';
import {
  AlertCircle,
  CreditCard,
  Edit3,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';

export interface IotRfidCardsTabProps {
  roleScope: 'hr_admin' | 'receptionist';
  cards: RfidCardDto[];
  offices: OfficeResponse[];
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  search: string;
  statusFilter: string;
  officeFilter: string;
  page: number;
  totalPages: number;
  totalItems: number;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onOfficeFilterChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onOpenRegister: () => void;
  onOpenEdit: (card: RfidCardDto) => void;
  onOpenRevoke: (card: RfidCardDto) => void;
  onDelete: (card: RfidCardDto) => void;
}

/**
 * Tab Manajemen Kartu RFID: daftar kartu fisik, binding ke peserta magang aktif,
 * Quick-Scan ENROLLMENT (lewat dialog), pemblokiran kartu hilang, serta filter status/kantor.
 */
export function IotRfidCardsTab({
  roleScope,
  cards,
  offices,
  isPending,
  isFetching,
  isError,
  errorMessage,
  search,
  statusFilter,
  officeFilter,
  page,
  totalPages,
  totalItems,
  onSearchChange,
  onStatusFilterChange,
  onOfficeFilterChange,
  onPageChange,
  onResetFilters,
  onRetry,
  onOpenRegister,
  onOpenEdit,
  onOpenRevoke,
  onDelete,
}: IotRfidCardsTabProps) {
  const isHrAdmin = roleScope === 'hr_admin';
  const hasFilters = Boolean(search || statusFilter || officeFilter);

  const buildRowActions = (card: RfidCardDto): RowActionItem[] => [
    {
      key: 'edit',
      label: 'Ubah Pemilik / Label',
      icon: Edit3,
      onSelect: () => onOpenEdit(card),
    },
    {
      key: 'revoke',
      label: 'Cabut / Blokir Kartu',
      icon: ShieldAlert,
      variant: 'destructive',
      hidden: card.status !== RfidCardStatus.ACTIVE,
      onSelect: () => onOpenRevoke(card),
    },
    {
      key: 'delete',
      label: 'Hapus Kartu',
      icon: Trash2,
      variant: 'destructive',
      onSelect: () => onDelete(card),
    },
  ];

  if (isPending && cards.length === 0) {
    return (
      <Card className="p-0">
        <TableLoader label="Memuat daftar kartu RFID..." />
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
            <p className="font-semibold">Gagal memuat daftar kartu RFID</p>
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
    { label: 'UID Kartu' },
    { label: 'Label' },
    { label: 'Peserta & Penempatan' },
    { label: 'Status' },
    { label: 'Catatan / Pencabutan' },
    { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
  ];

  const emptyMessage = hasFilters
    ? 'Tidak ada kartu RFID yang sesuai dengan filter pencarian.'
    : 'Belum ada kartu RFID terdaftar. Gunakan Quick-Scan atau masukkan UID kartu untuk memulai.';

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
  ) : (
    <Button
      type="button"
      size="sm"
      onClick={onOpenRegister}
      className="min-h-9 pointer-coarse:min-h-11 gap-1.5"
    >
      <Plus className="size-4" aria-hidden="true" />
      Daftarkan Kartu Pertama
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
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
              placeholder="Cari UID kartu, nama, atau NIM..."
              aria-label="Cari kartu RFID"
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
            value={statusFilter || '__all__'}
            onValueChange={(v) => onStatusFilterChange(v === '__all__' ? '' : v)}
          >
            <SelectTrigger
              aria-label="Filter status kartu"
              className="h-9 pointer-coarse:h-11 w-full sm:w-44"
            >
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Semua Status</SelectItem>
              <SelectItem value={RfidCardStatus.ACTIVE}>Aktif</SelectItem>
              <SelectItem value={RfidCardStatus.LOST}>Hilang / Diblokir</SelectItem>
              <SelectItem value={RfidCardStatus.REVOKED}>Dicabut</SelectItem>
              <SelectItem value={RfidCardStatus.INACTIVE}>Nonaktif</SelectItem>
            </SelectContent>
          </Select>

          {isHrAdmin ? (
            <Select
              value={officeFilter || '__all__'}
              onValueChange={(v) => onOfficeFilterChange(v === '__all__' ? '' : v)}
            >
              <SelectTrigger
                aria-label="Filter unit kantor kartu"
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
          ) : null}
        </div>

        <Button
          type="button"
          onClick={onOpenRegister}
          className="min-h-9 pointer-coarse:min-h-11 shrink-0 gap-1.5"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Daftarkan Kartu RFID</span>
        </Button>
      </div>

      <ResponsiveDataView
        rows={cards}
        rowKey={(row) => row.id}
        tableBreakpoint="wide"
        compactHeader={{
          title: 'Daftar Kartu RFID',
          description: `Menampilkan ${cards.length} dari ${totalItems} kartu`,
        }}
        emptyState={{
          icon: CreditCard,
          title: 'Belum ada kartu RFID',
          message: emptyMessage,
          action: emptyAction,
        }}
        desktop={
          <DataTableCard
            title="Daftar Kartu RFID"
            description="Setiap peserta aktif hanya boleh memegang satu kartu RFID berstatus Aktif."
            columns={columns}
            isEmpty={cards.length === 0}
            emptyIcon={CreditCard}
            emptyTitle="Belum ada kartu RFID"
            emptyMessage={emptyMessage}
            emptyAction={emptyAction}
          >
            {cards.map((card) => {
              const statusMeta = getCardStatusMeta(card.status);
              const intern = card.intern;
              const officeName = intern?.activeInternship?.officeLocation?.name ?? null;
              const deptName = intern?.activeInternship?.department?.name ?? null;

              return (
                <tr key={card.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-3.5">
                    <code className="rounded bg-muted px-2 py-1 font-mono text-xs font-semibold text-foreground">
                      {card.uid}
                    </code>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-foreground">{card.label || '-'}</td>
                  <td className="px-4 py-3.5">
                    {intern ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">
                          {intern.fullName || '-'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {intern.studentNumber}
                          {officeName ? ` · ${officeName}` : ''}
                          {deptName ? ` (${deptName})` : ''}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Belum ditautkan ke peserta
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant="outline" className={statusMeta.toneClass}>
                      {statusMeta.label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted-foreground">
                    {card.revokeReason ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">{card.revokeReason}</span>
                        {card.revokedAt ? <span>{formatDateTime(card.revokedAt)}</span> : null}
                      </div>
                    ) : card.issuedAt ? (
                      `Terbit ${formatDateTime(card.issuedAt)}`
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <RowActionsMenu items={buildRowActions(card)} label="Aksi kartu" />
                  </td>
                </tr>
              );
            })}
          </DataTableCard>
        }
        renderCard={(card) => {
          const statusMeta = getCardStatusMeta(card.status);
          const intern = card.intern;

          return (
            <DataCard
              title={<span className="font-mono">{card.uid}</span>}
              subtitle={card.label || 'Tanpa label fisik'}
              badge={
                <Badge variant="outline" className={statusMeta.toneClass}>
                  {statusMeta.label}
                </Badge>
              }
              fields={[
                {
                  label: 'Pemilik Peserta',
                  value: intern
                    ? `${intern.fullName ?? '-'} (${intern.studentNumber})`
                    : 'Belum ditautkan',
                  spanFull: true,
                },
                {
                  label: 'Unit Penempatan',
                  value: intern?.activeInternship?.officeLocation?.name ?? '-',
                },
                {
                  label: 'Keterangan',
                  value: card.revokeReason || (card.issuedAt ? formatDateTime(card.issuedAt) : '-'),
                },
              ]}
              menuItems={buildRowActions(card)}
              menuLabel="Aksi kartu"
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
                  {totalItems} kartu)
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
