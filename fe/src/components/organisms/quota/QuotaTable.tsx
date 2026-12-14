'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { QuotaItem } from '@/types/api/quota.types';
import { Building2, Edit, Eye, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

interface QuotaTableProps {
  quotas: QuotaItem[];
  onDelete: (quota: QuotaItem) => void;
  onToggleActive?: (quota: QuotaItem) => void;
  onResetFilter?: () => void;
}

const PAGE_SIZE = 10;

export function QuotaTable({ quotas, onDelete, onResetFilter }: QuotaTableProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(quotas.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedQuotas = quotas.slice(startIdx, startIdx + PAGE_SIZE);

  const buildMenuItems = (quota: QuotaItem): RowActionItem[] => [
    {
      key: 'detail',
      label: 'Lihat Detail',
      icon: Eye,
      href: `/hr_admin/quotas/${quota.id}`,
    },
    {
      key: 'edit',
      label: 'Edit Kuota',
      icon: Edit,
      href: `/hr_admin/quotas/${quota.id}/edit`,
    },
    {
      key: 'delete',
      label: 'Hapus Kuota',
      icon: Trash2,
      variant: 'destructive',
      onSelect: () => onDelete(quota),
    },
  ];

  const emptyAction = onResetFilter ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onResetFilter}
      className="min-h-9 pointer-coarse:min-h-11"
    >
      <RotateCcw className="mr-1.5 size-3.5" />
      Reset Filter
    </Button>
  ) : (
    <Button asChild className="min-h-9 gap-2 pointer-coarse:min-h-11">
      <Link href="/hr_admin/quotas/create">
        <Plus className="size-4" />
        Tambah Kuota Kantor
      </Link>
    </Button>
  );

  const emptyTitle = onResetFilter ? 'Tidak ada kuota yang cocok' : 'Belum ada data kuota kantor';
  const emptyMessage = onResetFilter
    ? 'Tidak ditemukan data kuota untuk kombinasi kantor dan departemen ini.'
    : 'Belum ada master kuota magang yang ditambahkan. Klik tombol di bawah untuk membuat kuota baru.';

  return (
    <ResponsiveDataView
      rows={pagedQuotas}
      rowKey={(q) => q.id}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Daftar Kuota Kantor',
        description: `${quotas.length} periode kuota`,
      }}
      emptyState={{
        icon: Users,
        title: emptyTitle,
        message: emptyMessage,
        action: emptyAction,
      }}
      desktop={
        <DataTableCard
          title="Daftar Kuota Kantor"
          description={`${quotas.length} periode kuota`}
          columns={[
            { label: 'Lokasi Kantor' },
            { label: 'Total Kapasitas', className: 'px-4 py-3 text-center font-medium' },
            { label: 'Alokasi Per Departemen' },
            { label: 'Status', className: 'px-4 py-3 text-center font-medium' },
            { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={quotas.length === 0}
          emptyIcon={Users}
          emptyTitle={emptyTitle}
          emptyMessage={emptyMessage}
          emptyAction={emptyAction}
        >
          {pagedQuotas.map((quota) => {
            const allocations = quota.departmentAllocations || [];
            const totalAllocated = allocations.reduce((sum, a) => sum + (a.capacity || 0), 0);

            return (
              <tr
                key={quota.id}
                className="border-b transition-colors last:border-0 hover:bg-muted/40"
              >
                <td className="px-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="shrink-0 rounded-lg bg-primary/10 p-2 text-primary">
                      <Building2 className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/hr_admin/quotas/${quota.id}`}
                        className="block font-semibold text-foreground break-words hover:underline"
                      >
                        {quota.officeLocation?.name ?? '-'}
                      </Link>
                      {quota.officeLocation?.address && (
                        <span className="block text-xs text-muted-foreground break-words">
                          {quota.officeLocation.address}
                        </span>
                      )}
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3.5 text-center">
                  <div className="flex flex-col items-center gap-1">
                    <Badge
                      variant="default"
                      className="px-2.5 py-0.5 font-mono text-xs tabular-nums"
                    >
                      {quota.totalCapacity} Peserta
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Teralokasi: {totalAllocated}
                    </span>
                  </div>
                </td>

                <td className="px-4 py-3.5">
                  {allocations.length === 0 ? (
                    <span className="text-xs italic text-muted-foreground">
                      Belum dibagi ke departemen
                    </span>
                  ) : (
                    <div className="flex max-w-md flex-wrap items-center gap-1.5">
                      {allocations.map((alloc) => (
                        <Badge
                          key={alloc.departmentId || alloc.id}
                          variant="secondary"
                          className="border bg-muted/60 px-2 py-0.5 text-xs font-normal"
                        >
                          <span className="mr-1 font-medium">
                            {alloc.department?.code ?? alloc.department?.name ?? 'Dept'}:
                          </span>
                          <strong className="text-foreground tabular-nums">{alloc.capacity}</strong>
                        </Badge>
                      ))}
                    </div>
                  )}
                </td>

                <td className="px-4 py-3.5 text-center">
                  <StatusBadge active={quota.isActive} />
                </td>

                <td className="px-4 py-3.5 text-right">
                  <RowActionsMenu items={buildMenuItems(quota)} />
                </td>
              </tr>
            );
          })}
        </DataTableCard>
      }
      renderCard={(quota) => {
        const allocations = quota.departmentAllocations || [];
        const totalAllocated = allocations.reduce((sum, a) => sum + (a.capacity || 0), 0);
        return (
          <DataCard
            title={quota.officeLocation?.name ?? 'Unit PLN'}
            subtitle={quota.officeLocation?.address ?? undefined}
            badge={<StatusBadge active={quota.isActive} />}
            fields={[
              {
                label: 'Kapasitas Total',
                value: `${quota.totalCapacity} Peserta (Teralokasi ${totalAllocated})`,
              },
            ]}
            menuItems={buildMenuItems(quota)}
            primaryAction={
              <Button
                asChild
                variant="outline"
                size="sm"
                className="min-h-9 w-full pointer-coarse:min-h-11"
              >
                <Link href={`/hr_admin/quotas/${quota.id}`}>
                  <Eye className="mr-1.5 size-3.5" />
                  Lihat Detail
                </Link>
              </Button>
            }
          >
            {allocations.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {allocations.map((alloc) => (
                  <Badge
                    key={alloc.departmentId || alloc.id}
                    variant="secondary"
                    className="border bg-muted/60 px-2 py-0.5 text-xs font-normal"
                  >
                    <span className="mr-1 font-medium">
                      {alloc.department?.code ?? alloc.department?.name ?? 'Dept'}:
                    </span>
                    <strong className="text-foreground tabular-nums">{alloc.capacity}</strong>
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs italic text-muted-foreground">Belum dibagi ke departemen</p>
            )}
          </DataCard>
        );
      }}
      pagination={
        <TablePagination
          page={safePage}
          totalPages={totalPages}
          description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, quotas.length)} dari ${quotas.length} kuota`}
          onPageChange={setPage}
        />
      }
    />
  );
}
