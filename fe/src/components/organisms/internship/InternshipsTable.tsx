'use client';

import { Button } from '@/components/atoms/button';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { InternshipResponse } from '@/types/api/internship.types';
import { formatDate } from '@/utils/string.format';
import {
  Archive,
  Award,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Play,
  RotateCcw,
  Users,
} from 'lucide-react';

export interface InternshipsTableProps {
  internships: InternshipResponse[];
  page?: number;
  totalPages?: number;
  total?: number;
  hasActiveFilter?: boolean;
  onResetFilters?: () => void;
  onPageChange?: (page: number) => void;
  onStart?: (id: string) => void;
  onFinish?: (id: string) => void;
  onOpenExtend?: (internship: InternshipResponse) => void;
  onOpenRescheduleStartDate?: (internship: InternshipResponse) => void;
  onOpenChangeDept?: (internship: InternshipResponse) => void;
  onOpenGenerateCert?: (internship: InternshipResponse) => void;
  onArchive?: (id: string) => void;
}

interface ActionHandlers {
  onStart?: (id: string) => void;
  onFinish?: (id: string) => void;
  onOpenExtend?: (internship: InternshipResponse) => void;
  onOpenRescheduleStartDate?: (internship: InternshipResponse) => void;
  onOpenChangeDept?: (internship: InternshipResponse) => void;
  onOpenGenerateCert?: (internship: InternshipResponse) => void;
  onArchive?: (id: string) => void;
}

export function getInternshipRowActions(
  internship: InternshipResponse,
  handlers: ActionHandlers,
): RowActionItem[] {
  const archivable =
    internship.status === 'COMPLETED' || internship.status === 'CERTIFICATE_GENERATED';

  return [
    {
      key: 'start',
      label: 'Mulai Magang',
      icon: Play,
      hidden: !(internship.status === 'PENDING' && handlers.onStart),
      onSelect: () => handlers.onStart?.(internship.id),
    },
    {
      key: 'finish',
      label: 'Selesaikan Magang',
      icon: CheckCircle2,
      hidden: !(internship.status === 'ACTIVE' && handlers.onFinish),
      onSelect: () => handlers.onFinish?.(internship.id),
    },
    {
      key: 'certificate',
      label: 'Terbitkan Sertifikat',
      icon: Award,
      hidden: !(internship.status === 'COMPLETED' && handlers.onOpenGenerateCert),
      onSelect: () => handlers.onOpenGenerateCert?.(internship),
    },
    {
      key: 'extend',
      label: 'Perpanjang Magang',
      icon: Calendar,
      hidden: !handlers.onOpenExtend,
      onSelect: () => handlers.onOpenExtend?.(internship),
    },
    {
      key: 'reschedule-start-date',
      label: 'Ubah Tanggal Masuk',
      icon: CalendarClock,
      hidden: !(internship.status === 'PENDING' && handlers.onOpenRescheduleStartDate),
      onSelect: () => handlers.onOpenRescheduleStartDate?.(internship),
    },
    {
      key: 'change-dept',
      label: 'Pindahkan Departemen & Mentor',
      icon: Building2,
      hidden: !handlers.onOpenChangeDept,
      onSelect: () => handlers.onOpenChangeDept?.(internship),
    },
    {
      key: 'archive',
      label: 'Arsipkan',
      icon: Archive,
      variant: 'destructive',
      hidden: !(archivable && handlers.onArchive),
      onSelect: () => handlers.onArchive?.(internship.id),
    },
  ];
}

/**
 * InternshipsTable — presenter responsif daftar magang & pusat kontrol (HR Admin).
 * Desktop (>=wide/main): tabel 7 kolom ringkas.
 * Tablet & Mobile (<wide/main): grid/list DataCard dengan sheet aksi & pagination tunggal.
 */
export function InternshipsTable({
  internships,
  page = 1,
  totalPages = 1,
  total = internships.length,
  hasActiveFilter = false,
  onResetFilters,
  onPageChange,
  onStart,
  onFinish,
  onOpenExtend,
  onOpenRescheduleStartDate,
  onOpenChangeDept,
  onOpenGenerateCert,
  onArchive,
}: InternshipsTableProps) {
  const actionHandlers: ActionHandlers = {
    onStart,
    onFinish,
    onOpenExtend,
    onOpenRescheduleStartDate,
    onOpenChangeDept,
    onOpenGenerateCert,
    onArchive,
  };

  const descriptionText = (
    <>
      {total} magang ditemukan
      {totalPages > 1 ? ` • Halaman ${page} dari ${totalPages}` : ''}
    </>
  );

  const emptyTitle = hasActiveFilter ? 'Peserta Magang Tidak Ditemukan' : 'Belum Ada Data Magang';
  const emptyMessage = hasActiveFilter
    ? 'Tidak ada data magang yang sesuai dengan pencarian atau filter yang dipilih.'
    : 'Belum ada magang yang tercatat di sistem.';
  const emptyAction =
    hasActiveFilter && onResetFilters ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onResetFilters}
        className="mt-2 gap-1.5 text-xs"
      >
        <RotateCcw className="size-3.5" />
        Reset Filter
      </Button>
    ) : undefined;

  const pagination = onPageChange ? (
    <TablePagination
      page={page}
      totalPages={totalPages}
      description={
        <>
          Menampilkan {internships.length} dari {total} magang (Halaman {page} dari {totalPages})
        </>
      }
      onPageChange={onPageChange}
    />
  ) : undefined;

  return (
    <ResponsiveDataView
      rows={internships}
      rowKey={(item) => item.id}
      tableBreakpoint="wide"
      compactColumns={2}
      ariaLabel="Daftar peserta magang"
      compactHeader={{
        title: 'Daftar Magang',
        description: descriptionText,
      }}
      emptyState={{
        icon: Users,
        title: emptyTitle,
        message: emptyMessage,
        action: emptyAction,
      }}
      pagination={pagination}
      desktop={
        <DataTableCard
          title="Daftar Magang"
          description={descriptionText}
          columns={[
            { label: 'Peserta' },
            { label: 'Instansi & Jurusan' },
            { label: 'Penempatan' },
            { label: 'Supervisor' },
            { label: 'Periode' },
            { label: 'Status' },
            { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={internships.length === 0}
          emptyIcon={Users}
          emptyTitle={emptyTitle}
          emptyMessage={emptyMessage}
          emptyAction={emptyAction}
        >
          {internships.map((internship) => {
            const supervisor = internship.supervisorAssignments?.[0]?.supervisor?.fullName ?? '-';
            const institutionName = internship.internProfile?.institution?.name ?? '-';
            const majorName = internship.internProfile?.major?.name;
            const departmentName = internship.department?.name ?? '-';
            const officeName = internship.officeLocation?.name;
            const rowActions = getInternshipRowActions(internship, actionHandlers);

            return (
              <tr
                key={internship.id}
                className="border-b transition-colors last:border-0 hover:bg-muted/40"
              >
                <td className="px-4 py-4">
                  <div className="flex min-w-0 flex-col">
                    <span className="break-words font-medium text-foreground">
                      {internship.internProfile?.user.fullName ?? '-'}
                    </span>
                    <span className="break-all text-xs text-muted-foreground">
                      {internship.internProfile?.studentNumber ||
                        internship.internProfile?.user.email}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="break-words text-foreground">{institutionName}</span>
                    {majorName ? (
                      <span className="break-words text-xs text-muted-foreground">{majorName}</span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-4">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="break-words font-medium text-foreground">
                      {departmentName}
                    </span>
                    {officeName ? (
                      <span className="break-words text-xs text-muted-foreground">
                        {officeName}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-4">
                  <span className="break-words text-foreground">{supervisor}</span>
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-col gap-0.5 whitespace-nowrap">
                    <span>{formatDate(internship.actualStartDate)}</span>
                    <span className="text-xs text-muted-foreground">
                      s.d. {formatDate(internship.actualEndDate)}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <StatusBadge status={internship.status} />
                </td>
                <td className="px-4 py-4 text-right">
                  <RowActionsMenu label="Aksi Magang" contentClassName="w-56" items={rowActions} />
                </td>
              </tr>
            );
          })}
        </DataTableCard>
      }
      renderCard={(internship) => {
        const supervisor = internship.supervisorAssignments?.[0]?.supervisor?.fullName ?? '-';
        const institution = [
          internship.internProfile?.institution?.name,
          internship.internProfile?.major?.name,
        ]
          .filter(Boolean)
          .join(' • ');
        const placement = [internship.department?.name, internship.officeLocation?.name]
          .filter(Boolean)
          .join(' • ');

        return (
          <DataCard
            title={internship.internProfile?.user.fullName ?? '-'}
            subtitle={
              internship.internProfile?.studentNumber || internship.internProfile?.user.email
            }
            badge={<StatusBadge status={internship.status} />}
            fields={[
              {
                label: 'Instansi & Jurusan',
                value: institution,
              },
              {
                label: 'Penempatan',
                value: placement,
              },
              {
                label: 'Supervisor',
                value: supervisor,
              },
              {
                label: 'Periode',
                value: `${formatDate(internship.actualStartDate)} s.d. ${formatDate(internship.actualEndDate)}`,
              },
            ]}
            menuItems={getInternshipRowActions(internship, actionHandlers)}
            menuLabel="Kelola"
          />
        );
      }}
    />
  );
}
