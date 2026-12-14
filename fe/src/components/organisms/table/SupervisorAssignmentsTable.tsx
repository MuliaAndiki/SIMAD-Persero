'use client';

import { Button } from '@/components/atoms/button';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import { formatDate } from '@/utils/string.format';
import { Users, XCircle } from 'lucide-react';
import { useState } from 'react';

export interface SupervisorAssignmentRow {
  id: string;
  internship?: {
    intern?: { fullName?: string | null; studentNumber?: string | null } | null;
    department?: { name?: string | null } | null;
    actualStartDate?: string | null;
    actualEndDate?: string | null;
    status?: string | null;
  } | null;
}

export interface SupervisorAssignmentsTableProps {
  assignments: SupervisorAssignmentRow[];
  isRemoving?: boolean;
  onRemoveAssignment: (assignmentId: string) => void | Promise<void>;
}

const PAGE_SIZE = 10;

/**
 * SupervisorAssignmentsTable — daftar intern bimbingan per supervisor.
 * Dibungkus @container/main lokal agar aman digunakan di halaman maupun modal.
 */
export function SupervisorAssignmentsTable({
  assignments,
  isRemoving,
  onRemoveAssignment,
}: SupervisorAssignmentsTableProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(assignments.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedAssignments = assignments.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div className="@container/main">
      <ResponsiveDataView
        rows={pagedAssignments}
        rowKey={(a) => a.id}
        tableBreakpoint="3xl"
        compactColumns={1}
        desktop={
          <DataTableCard
            title="Daftar Bimbingan"
            description={`${assignments.length} peserta magang ditugaskan`}
            columns={[
              { label: 'Magang' },
              { label: 'Departemen' },
              { label: 'Periode' },
              { label: 'Status' },
              { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
            ]}
            isEmpty={assignments.length === 0}
            emptyIcon={Users}
            emptyMessage="Belum ada peserta bimbingan."
          >
            {pagedAssignments.map((assignment) => (
              <tr
                key={assignment.id}
                className="border-b transition-colors last:border-0 hover:bg-muted/40"
              >
                <td className="px-4 py-3.5">
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium break-words">
                      {assignment.internship?.intern?.fullName ?? '-'}
                    </span>
                    <span className="text-xs text-muted-foreground break-all">
                      {assignment.internship?.intern?.studentNumber ?? '-'}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5 break-words">
                  {assignment.internship?.department?.name ?? '-'}
                </td>
                <td className="px-4 py-3.5 text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span>{formatDate(assignment.internship?.actualStartDate ?? null)}</span>
                    <span className="text-xs text-muted-foreground">
                      s.d. {formatDate(assignment.internship?.actualEndDate ?? null)}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  {assignment.internship?.status ? (
                    <StatusBadge status={assignment.internship.status} />
                  ) : (
                    '-'
                  )}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isRemoving}
                    onClick={() => {
                      void onRemoveAssignment(assignment.id);
                    }}
                    className="min-h-9 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 pointer-coarse:min-h-11"
                  >
                    <XCircle className="size-3.5" />
                    Lepas
                  </Button>
                </td>
              </tr>
            ))}
          </DataTableCard>
        }
        renderCard={(assignment) => {
          const period = `${formatDate(assignment.internship?.actualStartDate ?? null)} - ${formatDate(assignment.internship?.actualEndDate ?? null)}`;
          return (
            <DataCard
              title={assignment.internship?.intern?.fullName ?? 'Peserta'}
              subtitle={assignment.internship?.intern?.studentNumber ?? undefined}
              badge={
                assignment.internship?.status ? (
                  <StatusBadge status={assignment.internship.status} />
                ) : undefined
              }
              fields={[
                { label: 'Departemen', value: assignment.internship?.department?.name ?? '-' },
                { label: 'Periode', value: period },
              ]}
              primaryAction={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRemoving}
                  onClick={() => {
                    void onRemoveAssignment(assignment.id);
                  }}
                  className="min-h-9 w-full gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 pointer-coarse:min-h-11"
                >
                  <XCircle className="size-3.5" />
                  Lepas Penugasan
                </Button>
              }
            />
          );
        }}
        pagination={
          <TablePagination
            page={safePage}
            totalPages={totalPages}
            description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, assignments.length)} dari ${assignments.length} peserta`}
            onPageChange={setPage}
          />
        }
      />
    </div>
  );
}
