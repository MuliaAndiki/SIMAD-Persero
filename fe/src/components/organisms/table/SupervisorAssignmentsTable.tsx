'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import { formatDate } from '@/utils/string.format';
import { ClipboardCheck, Users, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export interface SupervisorAssignmentRow {
  id: string;
  internshipId?: string;
  assignedAt?: string;
  endedAt?: string | null;
  isActive?: boolean;
  internship?: {
    id?: string;
    intern?: {
      fullName?: string | null;
      email?: string | null;
      studentNumber?: string | null;
    } | null;
    department?: { name?: string | null } | null;
    officeLocation?: { name?: string | null } | null;
    actualStartDate?: string | null;
    actualEndDate?: string | null;
    status?: string | null;
    evaluation?: {
      id: string;
      status: string;
      finalScore: number | null;
      grade: string | null;
    } | null;
  } | null;
}

export interface SupervisorAssignmentsTableProps {
  assignments: SupervisorAssignmentRow[];
  mode?: 'active' | 'history';
  isRemoving?: boolean;
  onRemoveAssignment?: (assignmentId: string) => void | Promise<void>;
}

const PAGE_SIZE = 10;

function EvaluationCell({
  internshipId,
  evaluation,
}: {
  internshipId?: string;
  evaluation?: NonNullable<SupervisorAssignmentRow['internship']>['evaluation'];
}) {
  if (!evaluation) {
    return <span className="text-xs text-muted-foreground">Belum dinilai</span>;
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge status={evaluation.status} />
        {evaluation.finalScore != null ? (
          <Badge variant="outline" className="font-mono text-[11px]">
            {evaluation.finalScore.toFixed(1)}
            {evaluation.grade ? ` (${evaluation.grade})` : ''}
          </Badge>
        ) : null}
      </div>
      {internshipId ? (
        <Link
          href={`/hr_admin/evaluations/${internshipId}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <ClipboardCheck className="size-3" />
          Rincian Nilai
        </Link>
      ) : null}
    </div>
  );
}

/**
 * SupervisorAssignmentsTable — daftar intern bimbingan aktif maupun riwayat terdahulu per mentor.
 * Dibungkus @container/main lokal agar aman digunakan di halaman detail maupun responsif mobile.
 */
export function SupervisorAssignmentsTable({
  assignments,
  mode = 'active',
  isRemoving,
  onRemoveAssignment,
}: SupervisorAssignmentsTableProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(assignments.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedAssignments = assignments.slice(startIdx, startIdx + PAGE_SIZE);

  const isHistory = mode === 'history';
  const cardTitle = isHistory ? 'Riwayat Bimbingan Terdahulu' : 'Daftar Bimbingan Aktif';
  const cardDescription = isHistory
    ? `${assignments.length} riwayat penugasan terdahulu`
    : `${assignments.length} peserta magang aktif dibimbing`;

  return (
    <div className="@container/main">
      <ResponsiveDataView
        rows={pagedAssignments}
        rowKey={(a) => a.id}
        tableBreakpoint="3xl"
        compactColumns={1}
        desktop={
          <DataTableCard
            title={cardTitle}
            description={cardDescription}
            columns={[
              { label: 'Magang' },
              { label: 'Penempatan' },
              { label: 'Periode' },
              { label: 'Status' },
              { label: 'Evaluasi' },
              ...(!isHistory && onRemoveAssignment
                ? [{ label: 'Aksi', className: 'px-4 py-3 text-right font-medium' }]
                : []),
            ]}
            isEmpty={assignments.length === 0}
            emptyIcon={Users}
            emptyMessage={
              isHistory ? 'Belum ada riwayat penugasan selesai.' : 'Belum ada peserta bimbingan.'
            }
          >
            {pagedAssignments.map((assignment) => {
              const targetInternshipId = assignment.internship?.id ?? assignment.internshipId;
              return (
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
                        {assignment.internship?.intern?.email
                          ? ` · ${assignment.internship.intern.email}`
                          : ''}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col">
                      <span className="font-medium break-words">
                        {assignment.internship?.department?.name ?? '-'}
                      </span>
                      {assignment.internship?.officeLocation?.name ? (
                        <span className="text-xs text-muted-foreground">
                          {assignment.internship.officeLocation.name}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-sm">
                    <div className="flex flex-col gap-0.5">
                      <span>{formatDate(assignment.internship?.actualStartDate ?? null)}</span>
                      <span className="text-xs text-muted-foreground">
                        s.d. {formatDate(assignment.internship?.actualEndDate ?? null)}
                      </span>
                      {isHistory && assignment.endedAt ? (
                        <span className="text-[11px] text-muted-foreground">
                          Berakhir {formatDate(assignment.endedAt)}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {assignment.internship?.status ? (
                      <StatusBadge status={assignment.internship.status} />
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <EvaluationCell
                      internshipId={targetInternshipId}
                      evaluation={assignment.internship?.evaluation}
                    />
                  </td>
                  {!isHistory && onRemoveAssignment ? (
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
                  ) : null}
                </tr>
              );
            })}
          </DataTableCard>
        }
        renderCard={(assignment) => {
          const targetInternshipId = assignment.internship?.id ?? assignment.internshipId;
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
                {
                  label: 'Evaluasi',
                  value: (
                    <EvaluationCell
                      internshipId={targetInternshipId}
                      evaluation={assignment.internship?.evaluation}
                    />
                  ),
                  spanFull: true,
                },
              ]}
              primaryAction={
                !isHistory && onRemoveAssignment ? (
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
                ) : undefined
              }
            />
          );
        }}
        pagination={
          totalPages > 1 ? (
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, assignments.length)} dari ${assignments.length} peserta`}
              onPageChange={setPage}
            />
          ) : undefined
        }
      />
    </div>
  );
}
