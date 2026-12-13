'use client';

import { Button } from '@/components/atoms/button';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { DepartmentResponse } from '@/types/api/department.types';
import { Building2, Pencil, Power } from 'lucide-react';
import { useState } from 'react';

export interface DepartmentTableProps {
  departments: DepartmentResponse[];
  onOpenEdit: (department: DepartmentResponse) => void;
  onToggleActive: (department: DepartmentResponse) => void;
  onResetFilter?: () => void;
}

const PAGE_SIZE = 10;

/**
 * DepartmentTable — organism daftar departemen (HR Admin).
 */
export function DepartmentTable({
  departments,
  onOpenEdit,
  onToggleActive,
  onResetFilter,
}: DepartmentTableProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(departments.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedDepartments = departments.slice(startIdx, startIdx + PAGE_SIZE);

  const buildActions = (department: DepartmentResponse): RowActionItem[] => [
    {
      key: 'edit',
      label: 'Edit',
      icon: Pencil,
      onSelect: () => onOpenEdit(department),
    },
    {
      key: 'toggle',
      label: department.isActive ? 'Nonaktifkan' : 'Aktifkan',
      icon: Power,
      onSelect: () => onToggleActive(department),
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
      Reset Filter
    </Button>
  ) : undefined;

  return (
    <ResponsiveDataView
      rows={pagedDepartments}
      rowKey={(dept) => dept.id}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Daftar Departemen',
        description: `${departments.length} departemen ditemukan`,
      }}
      emptyState={{
        icon: Building2,
        title: 'Belum ada departemen',
        message: 'Belum ada departemen yang cocok dengan filter saat ini.',
        action: emptyAction,
      }}
      desktop={
        <DataTableCard
          title="Daftar Departemen"
          description={`${departments.length} departemen ditemukan`}
          columns={[
            { label: 'Kode' },
            { label: 'Nama' },
            { label: 'Deskripsi' },
            { label: 'Status' },
            { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={departments.length === 0}
          emptyIcon={Building2}
          emptyTitle="Belum ada departemen"
          emptyMessage="Belum ada departemen yang cocok dengan filter saat ini."
          emptyAction={emptyAction}
        >
          {pagedDepartments.map((department) => (
            <tr
              key={department.id}
              className="border-b transition-colors last:border-0 hover:bg-muted/40"
            >
              <td className="px-4 py-3.5 font-mono text-xs font-semibold">{department.code}</td>
              <td className="px-4 py-3.5 font-medium break-words">{department.name}</td>
              <td className="max-w-md px-4 py-3.5 text-sm text-muted-foreground break-words">
                {department.description || '-'}
              </td>
              <td className="px-4 py-3.5">
                <StatusBadge active={department.isActive} />
              </td>
              <td className="px-4 py-3.5 text-right">
                <RowActionsMenu items={buildActions(department)} />
              </td>
            </tr>
          ))}
        </DataTableCard>
      }
      renderCard={(department) => (
        <DataCard
          title={department.name}
          subtitle={`Kode: ${department.code}`}
          badge={<StatusBadge active={department.isActive} />}
          fields={[
            {
              label: 'Deskripsi',
              value: department.description || '-',
              className: 'break-words',
            },
          ]}
          menuItems={buildActions(department)}
          primaryAction={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenEdit(department)}
              className="min-h-9 w-full gap-1.5 pointer-coarse:min-h-11"
            >
              <Pencil className="size-3.5" />
              Edit Departemen
            </Button>
          }
        />
      )}
      pagination={
        <TablePagination
          page={safePage}
          totalPages={totalPages}
          description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, departments.length)} dari ${departments.length} departemen`}
          onPageChange={setPage}
        />
      }
    />
  );
}
