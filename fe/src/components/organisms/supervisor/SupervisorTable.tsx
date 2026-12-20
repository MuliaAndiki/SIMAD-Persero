'use client';

import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { DepartmentResponse } from '@/types/api/department.types';
import type { OfficeResponse } from '@/types/api/office.types';
import type { SupervisorResponse } from '@/types/api/supervisor.types';
import type { AlertContexType } from '@/types/ui';
import { Briefcase, Building2, Eye, History, Pencil, Trash2, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

export interface SupervisorTableProps {
  supervisors: SupervisorResponse[];
  offices?: OfficeResponse[];
  departments?: DepartmentResponse[];
  onEditSupervisor?: (id: string) => void;
  onDeleteSupervisor?: (id: string) => void;
  onViewAuditLog?: (userId: string, userName: string) => void;
  alert: AlertContexType;
}

/**
 * SupervisorTable — organism tabel daftar supervisor (HR Admin)
 * dengan presenter kartu responsif (<wide/main) dan client pagination.
 */
export function SupervisorTable({
  supervisors,
  offices,
  departments,
  onEditSupervisor,
  onDeleteSupervisor,
  onViewAuditLog,
  alert,
}: SupervisorTableProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(supervisors.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedSupervisors = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return supervisors.slice(start, start + PAGE_SIZE);
  }, [supervisors, safePage]);

  const getOfficeName = (supervisor: SupervisorResponse) => {
    if (supervisor.officeLocation?.name) return supervisor.officeLocation.name;
    if (supervisor.officeId && offices) {
      const found = offices.find((o) => o.id === supervisor.officeId);
      if (found) return found.name;
    }
    return '-';
  };

  const getDeptName = (supervisor: SupervisorResponse) => {
    if (supervisor.department?.name) return supervisor.department.name;
    if (supervisor.departmentId && departments) {
      const found = departments.find((d) => d.id === supervisor.departmentId);
      if (found) return found.name;
    }
    return '-';
  };

  const buildActions = (supervisor: SupervisorResponse): RowActionItem[] => [
    {
      key: 'detail',
      label: 'Detail',
      icon: Eye,
      href: `/hr_admin/supervisors/${supervisor.id}`,
    },
    {
      key: 'edit',
      label: 'Ubah',
      icon: Pencil,
      hidden: !onEditSupervisor,
      onSelect: () => onEditSupervisor?.(supervisor.id),
    },
    {
      key: 'history',
      label: 'Riwayat Aktivitas',
      icon: History,
      hidden: !onViewAuditLog || !supervisor.id,
      onSelect: () => onViewAuditLog?.(supervisor.id, supervisor.fullName),
    },
    {
      key: 'delete',
      label: 'Hapus',
      icon: Trash2,
      variant: 'destructive',
      hidden: !onDeleteSupervisor,
      onSelect: () =>
        alert.confirm({
          title: 'Hapus',
          deskripsi: 'Apakah Anda ingin menghapus mentor ini?',
          icon: 'question',
          confirmButtonText: 'Hapus',
          onConfirm: () => {
            onDeleteSupervisor?.(supervisor.id);
          },
        }),
    },
  ];

  const rangeStart = supervisors.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, supervisors.length);

  return (
    <ResponsiveDataView
      rows={pagedSupervisors}
      rowKey={(supervisor) => supervisor.id}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Daftar Mentor',
        description: `${supervisors.length} mentor ditemukan`,
      }}
      emptyState={{
        icon: UserCheck,
        title: 'Belum Ada Mentor',
        message: 'Belum ada mentor yang cocok dengan filter.',
      }}
      desktop={
        <DataTableCard
          title="Daftar Mentor"
          description={`${supervisors.length} mentor ditemukan`}
          columns={[
            { label: 'Nama' },
            { label: 'Surel' },
            { label: 'Kantor' },
            { label: 'Departemen' },
            { label: 'Status' },
            { label: 'Bimbingan Aktif' },
            { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={pagedSupervisors.length === 0}
          emptyIcon={UserCheck}
          emptyMessage="Belum ada mentor yang cocok dengan filter."
        >
          {pagedSupervisors.map((supervisor) => (
            <tr
              key={supervisor.id}
              className="border-b transition-colors last:border-0 hover:bg-muted/40"
            >
              <td className="px-4 py-4 font-medium">
                <Link
                  href={`/hr_admin/supervisors/${supervisor.id}`}
                  className="text-foreground hover:text-primary hover:underline transition-colors"
                >
                  {supervisor.fullName}
                </Link>
              </td>
              <td className="px-4 py-4 text-muted-foreground">{supervisor.email}</td>
              <td className="px-4 py-4">
                <div className="flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-muted-foreground shrink-0" />
                  <span>{getOfficeName(supervisor)}</span>
                </div>
              </td>
              <td className="px-4 py-4">
                <div className="flex items-center gap-1.5">
                  <Briefcase className="size-3.5 text-muted-foreground shrink-0" />
                  <span>{getDeptName(supervisor)}</span>
                </div>
              </td>
              <td className="px-4 py-4">
                <StatusBadge active={supervisor.isActive} />
              </td>
              <td className="px-4 py-4">{supervisor.activeAssignmentsCount}</td>
              <td className="px-4 py-4 text-right">
                <RowActionsMenu
                  label="Opsi"
                  contentClassName="w-52"
                  items={buildActions(supervisor)}
                />
              </td>
            </tr>
          ))}
        </DataTableCard>
      }
      renderCard={(supervisor) => (
        <DataCard
          title={
            <Link
              href={`/hr_admin/supervisors/${supervisor.id}`}
              className="hover:text-primary hover:underline transition-colors"
            >
              {supervisor.fullName}
            </Link>
          }
          subtitle={<span className="break-all">{supervisor.email}</span>}
          badge={<StatusBadge active={supervisor.isActive} />}
          fields={[
            { label: 'Kantor', value: getOfficeName(supervisor) },
            { label: 'Departemen', value: getDeptName(supervisor) },
            {
              label: 'Bimbingan Aktif',
              value: `${supervisor.activeAssignmentsCount ?? 0} peserta`,
              spanFull: true,
            },
          ]}
          menuItems={buildActions(supervisor)}
          menuLabel="Aksi Mentor"
        />
      )}
      pagination={
        totalPages > 1 ? (
          <TablePagination
            page={safePage}
            totalPages={totalPages}
            description={
              <span>
                Menampilkan {rangeStart} - {rangeEnd} dari{' '}
                <strong className="font-semibold text-foreground">{supervisors.length}</strong>{' '}
                mentor
              </span>
            }
            onPageChange={setPage}
          />
        ) : undefined
      }
    />
  );
}
