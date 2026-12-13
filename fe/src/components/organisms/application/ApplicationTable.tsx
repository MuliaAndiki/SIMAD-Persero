'use client';

import { Button } from '@/components/atoms/button';
import { REVIEWABLE_STATUSES } from '@/components/organisms/application/ApplicationReviewDetail';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { ApplicationResponse, ApplicationStatusValue } from '@/types/api/application.types';
import { formatDate } from '@/utils/string.format';
import { Eye, FileText } from 'lucide-react';
import { useState } from 'react';

export interface ApplicationTableProps {
  applications: ApplicationResponse[];
  onSelectApplication: (id: string) => void;
  onReviewApplication: (app: ApplicationResponse) => void;
  onResetFilter?: () => void;
}

const PAGE_SIZE = 10;

/**
 * ApplicationTable — organism daftar pengajuan magang (HR Admin).
 * Desktop (@wide/main) menampilkan tabel; di bawah itu DataCard responsif dengan pagination.
 */
export function ApplicationTable({
  applications,
  onSelectApplication,
  onReviewApplication,
  onResetFilter,
}: ApplicationTableProps) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(applications.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedApps = applications.slice(startIdx, startIdx + PAGE_SIZE);

  const openApplication = (app: ApplicationResponse, reviewable: boolean) => {
    if (reviewable) {
      onReviewApplication(app);
    } else {
      onSelectApplication(app.id);
    }
  };

  const resetAction = onResetFilter ? (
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
      rows={pagedApps}
      rowKey={(app) => app.id}
      tableBreakpoint="wide"
      compactHeader={{
        title: 'Daftar Pengajuan',
        description: `${applications.length} pengajuan ditemukan`,
      }}
      emptyState={{
        icon: FileText,
        title: 'Belum ada pengajuan',
        message: 'Belum ada pengajuan yang cocok dengan filter saat ini.',
        action: resetAction,
      }}
      desktop={
        <DataTableCard
          title="Daftar Pengajuan"
          description={`${applications.length} pengajuan ditemukan`}
          columns={[
            { label: 'No. Pengajuan' },
            { label: 'Peserta' },
            { label: 'Periode' },
            { label: 'Status' },
            { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
          ]}
          isEmpty={applications.length === 0}
          emptyIcon={FileText}
          emptyTitle="Belum ada pengajuan"
          emptyMessage="Belum ada pengajuan yang cocok dengan filter saat ini."
          emptyAction={resetAction}
        >
          {pagedApps.map((app) => {
            const reviewable = REVIEWABLE_STATUSES.includes(app.status as ApplicationStatusValue);
            return (
              <tr
                key={app.id}
                className="border-b transition-colors last:border-0 hover:bg-muted/40"
              >
                <td className="px-4 py-3.5 font-mono text-xs font-medium break-all">
                  {app.applicationNumber ?? '-'}
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium break-words">
                      {app.internProfile?.user.fullName ?? '-'}
                    </span>
                    <span className="text-xs text-muted-foreground break-all">
                      {app.internProfile?.studentNumber || app.internProfile?.user.email || '-'}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex flex-col gap-0.5 text-sm">
                    <span>{formatDate(app.requestedStartDate)}</span>
                    <span className="text-xs text-muted-foreground">
                      s.d. {formatDate(app.requestedEndDate)}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={app.status} />
                </td>
                <td className="px-4 py-3.5 text-right">
                  <Button
                    type="button"
                    variant={reviewable ? 'default' : 'outline'}
                    size="sm"
                    className="min-h-9 gap-1.5 pointer-coarse:min-h-11"
                    onClick={() => openApplication(app, reviewable)}
                  >
                    <Eye className="size-3.5" />
                    {reviewable ? 'Tinjau' : 'Detail'}
                  </Button>
                </td>
              </tr>
            );
          })}
        </DataTableCard>
      }
      renderCard={(app) => {
        const reviewable = REVIEWABLE_STATUSES.includes(app.status as ApplicationStatusValue);
        const periodLabel = `${formatDate(app.requestedStartDate)} - ${formatDate(app.requestedEndDate)}`;
        return (
          <DataCard
            title={app.internProfile?.user.fullName ?? 'Calon Peserta'}
            subtitle={app.applicationNumber ?? undefined}
            badge={<StatusBadge status={app.status} />}
            fields={[
              {
                label: 'Identitas',
                value: app.internProfile?.studentNumber || app.internProfile?.user.email || '-',
                className: 'break-all',
              },
              {
                label: 'Periode Magang',
                value: periodLabel,
              },
            ]}
            primaryAction={
              <Button
                type="button"
                variant={reviewable ? 'default' : 'outline'}
                size="sm"
                className="min-h-9 w-full gap-1.5 pointer-coarse:min-h-11"
                onClick={() => openApplication(app, reviewable)}
              >
                <Eye className="size-3.5" />
                {reviewable ? 'Tinjau Pengajuan' : 'Lihat Detail'}
              </Button>
            }
          />
        );
      }}
      pagination={
        <TablePagination
          page={safePage}
          totalPages={totalPages}
          description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, applications.length)} dari ${applications.length} pengajuan`}
          onPageChange={setPage}
        />
      }
    />
  );
}
