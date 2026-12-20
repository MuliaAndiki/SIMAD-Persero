'use client';

import { Badge } from '@/components/atoms/badge';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { OfficeResponse } from '@/types/api/office.types';
import type { ReceptionistResponse } from '@/types/api/receptionist.types';
import type { AlertContexType } from '@/types/ui';
import { Building2, Eye, Pencil, Trash2, UserCog } from 'lucide-react';
import Link from 'next/link';

export interface ReceptionistTableProps {
  receptionists: ReceptionistResponse[];
  offices: OfficeResponse[];
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  alert: AlertContexType;
}

export function ReceptionistTable({
  receptionists,
  offices,
  page = 1,
  totalPages = 1,
  total,
  onPageChange,
  onEdit,
  onDelete,
  alert,
}: ReceptionistTableProps) {
  const getOfficeName = (item: ReceptionistResponse) => {
    if (item.officeLocation?.name) return item.officeLocation.name;
    if (!item.officeId) return '-';
    return offices.find((o) => o.id === item.officeId)?.name ?? '-';
  };

  const buildActions = (item: ReceptionistResponse): RowActionItem[] => [
    {
      key: 'detail',
      label: 'Detail',
      icon: Eye,
      href: `/hr_admin/receptionists/${item.id}`,
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Pencil,
      onSelect: () => onEdit(item.id),
    },
    {
      key: 'delete',
      label: 'Hapus',
      icon: Trash2,
      variant: 'destructive',
      onSelect: () =>
        alert.confirm({
          title: 'Hapus Resepsionis?',
          deskripsi: 'Akun ini akan dinonaktifkan dan tidak bisa login kembali.',
          icon: 'question',
          confirmButtonText: 'Hapus',
          onConfirm: () => onDelete(item.id),
        }),
    },
  ];

  const descriptionText =
    total != null
      ? `${total} resepsionis terdaftar`
      : `${receptionists.length} resepsionis ditemukan`;

  return (
    <ResponsiveDataView
      rows={receptionists}
      rowKey={(item) => item.id}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Daftar Resepsionis',
        description: descriptionText,
      }}
      emptyState={{
        icon: UserCog,
        title: 'Belum Ada Resepsionis',
        message: 'Belum ada resepsionis yang terdaftar.',
      }}
      desktop={
        <DataTableCard
          title="Daftar Resepsionis"
          description={descriptionText}
          columns={[
            { label: 'Nama' },
            { label: 'Email' },
            { label: 'Kantor Penugasan' },
            { label: 'Cakupan Akses' },
            { label: 'Status' },
            { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={receptionists.length === 0}
          emptyIcon={UserCog}
          emptyMessage="Belum ada resepsionis yang terdaftar."
        >
          {receptionists.map((item) => (
            <tr
              key={item.id}
              className="border-b transition-colors last:border-0 hover:bg-muted/40"
            >
              <td className="px-4 py-4 font-medium">
                <Link
                  href={`/hr_admin/receptionists/${item.id}`}
                  className="text-foreground hover:text-primary hover:underline transition-colors"
                >
                  {item.fullName}
                </Link>
              </td>
              <td className="px-4 py-4 text-muted-foreground">{item.email}</td>
              <td className="px-4 py-4">
                <div className="flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-muted-foreground shrink-0" />
                  <span className="font-medium">{getOfficeName(item)}</span>
                </div>
              </td>
              <td className="px-4 py-4">
                <Badge
                  variant="outline"
                  className="bg-primary/5 text-primary text-[11px] font-medium border-primary/20"
                >
                  Semua Departemen
                </Badge>
              </td>
              <td className="px-4 py-4">
                <StatusBadge active={item.isActive} />
              </td>

              <td className="px-4 py-4 text-right">
                <RowActionsMenu items={buildActions(item)} />
              </td>
            </tr>
          ))}
        </DataTableCard>
      }
      renderCard={(item) => (
        <DataCard
          title={
            <Link
              href={`/hr_admin/receptionists/${item.id}`}
              className="hover:text-primary hover:underline transition-colors"
            >
              {item.fullName}
            </Link>
          }
          subtitle={<span className="break-all">{item.email}</span>}
          badge={<StatusBadge active={item.isActive} />}
          fields={[
            { label: 'Kantor Penugasan', value: getOfficeName(item) },
            {
              label: 'Cakupan Akses',
              value: 'Semua Departemen',
            },
          ]}
          menuItems={buildActions(item)}
          menuLabel="Aksi Resepsionis"
        />
      )}
      pagination={
        onPageChange && totalPages > 1 ? (
          <TablePagination
            page={page}
            totalPages={totalPages}
            description={
              <>
                Halaman {page} dari {totalPages} {total != null ? `(${total} resepsionis)` : ''}
              </>
            }
            onPageChange={onPageChange}
          />
        ) : undefined
      }
    />
  );
}
