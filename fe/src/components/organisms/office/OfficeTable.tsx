'use client';

import { DEFAULT_ATTENDANCE_HOURS } from '@/constants/attendance.constants';

import { Badge } from '@/components/atoms/badge';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { OfficeResponse } from '@/types/api/office.types';
import { Building2, Clock, Eye, MapPin, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

export interface OfficeTableProps {
  offices: OfficeResponse[];
  isDeleting: boolean;
  onDelete: (office: OfficeResponse) => void;
}

/**
 * OfficeTable — organism tabel daftar kantor (HR Admin).
 * Mendukung tampilan kartu responsif di bawah @wide/main dan paginasi klien.
 */
export function OfficeTable({ offices, isDeleting, onDelete }: OfficeTableProps) {
  const router = useRouter();
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(offices.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedOffices = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return offices.slice(start, start + PAGE_SIZE);
  }, [offices, safePage]);

  const buildActions = (office: OfficeResponse): RowActionItem[] => [
    {
      key: 'detail',
      label: 'Lihat Detail',
      icon: Eye,
      href: `/hr_admin/offices/${office.id}`,
    },
    {
      key: 'edit',
      label: 'Edit Kantor & Jadwal',
      icon: Pencil,
      href: `/hr_admin/offices/${office.id}/edit`,
    },
    {
      key: 'delete',
      label: 'Hapus Kantor',
      icon: Trash2,
      variant: 'destructive',
      disabled: isDeleting,
      onSelect: () => onDelete(office),
    },
  ];

  const rangeStart = offices.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, offices.length);

  return (
    <ResponsiveDataView
      rows={pagedOffices}
      rowKey={(office) => office.id}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Daftar Kantor',
        description: `${offices.length} kantor ditemukan`,
      }}
      emptyState={{
        icon: MapPin,
        title: 'Belum Ada Kantor',
        message: 'Belum ada kantor yang cocok dengan filter.',
      }}
      desktop={
        <DataTableCard
          title="Daftar Kantor"
          description={`${offices.length} kantor ditemukan`}
          columns={[
            { label: 'Nama Kantor' },
            { label: 'Departemen' },
            { label: 'Jadwal Presensi (WIB)' },
            { label: 'Alamat' },
            { label: 'Radius' },
            { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={pagedOffices.length === 0}
          emptyIcon={MapPin}
          emptyMessage="Belum ada kantor yang cocok dengan filter."
        >
          {pagedOffices.map((office) => {
            const setting = office.attendanceSetting;

            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: row navigation duplicates the Detail menu item
              <tr
                key={office.id}
                className="border-b transition-colors last:border-0 hover:bg-muted/40 cursor-pointer"
                onClick={() => router.push(`/hr_admin/offices/${office.id}`)}
              >
                <td className="px-4 py-4">
                  <div className="flex items-center gap-2">
                    <Building2 className="size-4 text-primary shrink-0" />
                    <span className="font-semibold text-foreground hover:underline">
                      {office.name}
                    </span>
                  </div>
                </td>

                <td className="px-4 py-4">
                  {office.departments.length === 0 ? (
                    <span className="text-xs text-muted-foreground italic">-</span>
                  ) : (
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {office.departments.map((department) => (
                        <Badge key={department.id} variant="secondary" className="text-xs">
                          {department.code}
                        </Badge>
                      ))}
                    </div>
                  )}
                </td>

                <td className="px-4 py-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <Clock className="size-3.5 text-primary" />
                      <span>
                        Batas:{' '}
                        <strong>
                          {setting?.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter} WIB
                        </strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Masuk {setting?.checkInStart ?? DEFAULT_ATTENDANCE_HOURS.checkInStart}-
                      {setting?.checkInEnd ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd} • Pulang{' '}
                      {setting?.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart}-
                      {setting?.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd}
                    </span>
                  </div>
                </td>

                <td className="max-w-xs truncate px-4 py-4 text-muted-foreground text-xs">
                  {office.address || '-'}
                </td>

                <td className="px-4 py-4">
                  <Badge variant="outline" className="font-mono text-xs">
                    {office.radiusMeter} m
                  </Badge>
                </td>

                {/* biome-ignore lint/a11y/useKeyWithClickEvents: stops row-navigation click from bubbling */}
                <td className="px-4 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                  <RowActionsMenu
                    label="Aksi Kantor"
                    contentClassName="w-48"
                    items={buildActions(office)}
                  />
                </td>
              </tr>
            );
          })}
        </DataTableCard>
      }
      renderCard={(office) => {
        const setting = office.attendanceSetting;
        return (
          <DataCard
            title={
              <Link href={`/hr_admin/offices/${office.id}`} className="hover:underline">
                {office.name}
              </Link>
            }
            subtitle={
              <span className="break-words">{office.address || 'Alamat belum diatur'}</span>
            }
            badge={
              <Badge variant="outline" className="font-mono text-xs">
                {office.radiusMeter} m
              </Badge>
            }
            fields={[
              {
                label: 'Batas Terlambat',
                value: `${setting?.lateAfter ?? DEFAULT_ATTENDANCE_HOURS.lateAfter} WIB`,
              },
              {
                label: 'Jam Masuk / Pulang',
                value: `${setting?.checkInStart ?? DEFAULT_ATTENDANCE_HOURS.checkInStart}-${setting?.checkInEnd ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd} / ${setting?.checkOutStart ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart}-${setting?.checkOutEnd ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd}`,
              },
            ]}
            menuItems={buildActions(office)}
            menuLabel="Aksi Kantor"
          >
            {office.departments.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {office.departments.map((department) => (
                  <Badge key={department.id} variant="secondary" className="text-xs">
                    {department.code}
                  </Badge>
                ))}
              </div>
            )}
          </DataCard>
        );
      }}
      pagination={
        totalPages > 1 ? (
          <TablePagination
            page={safePage}
            totalPages={totalPages}
            description={
              <span>
                Menampilkan {rangeStart} - {rangeEnd} dari{' '}
                <strong className="font-semibold text-foreground">{offices.length}</strong> kantor
              </span>
            }
            onPageChange={setPage}
          />
        ) : undefined
      }
    />
  );
}
