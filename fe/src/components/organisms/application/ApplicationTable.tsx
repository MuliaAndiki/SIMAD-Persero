'use client';

import { Button } from '@/components/atoms/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/atoms/tooltip';
import { REVIEWABLE_STATUSES } from '@/components/organisms/application/ApplicationReviewDetail';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import type { ApplicationResponse, ApplicationStatusValue } from '@/types/api/application.types';
import { formatDate } from '@/utils/string.format';
import { CheckCircle2, Eye, FileText, XCircle } from 'lucide-react';

export interface ApplicationTableProps {
  applications: ApplicationResponse[];
  onSelectApplication: (id: string) => void;
  onReviewApplication: (app: ApplicationResponse) => void;
}

/**
 * ApplicationTable — organism tabel daftar pengajuan magang (HR Admin).
 * Presentasi murni; review/approve/tolak ditangani di halaman detail.
 */
export function ApplicationTable({
  applications,
  onSelectApplication,
  onReviewApplication,
}: ApplicationTableProps) {
  return (
    <DataTableCard
      title="Daftar Pengajuan"
      description={`${applications.length} pengajuan ditemukan`}
      columns={[
        { label: 'No. Pengajuan' },
        { label: 'Peserta' },
        { label: 'Periode' },
        { label: 'Status' },
        { label: 'Aksi', className: 'px-6 py-3 text-right font-medium' },
      ]}
      isEmpty={applications.length === 0}
      emptyIcon={FileText}
      emptyMessage="Belum ada pengajuan yang cocok dengan filter."
    >
      {applications.map((app) => {
        const reviewable = REVIEWABLE_STATUSES.includes(app.status as ApplicationStatusValue);
        return (
          <tr key={app.id} className="border-b transition-colors last:border-0 hover:bg-muted/40">
            <td className="px-6 py-4 font-medium">{app.applicationNumber ?? '-'}</td>
            <td className="px-6 py-4">
              <div className="flex flex-col">
                <span className="font-medium">{app.internProfile?.user.fullName ?? '-'}</span>
                <span className="text-xs text-muted-foreground">
                  {app.internProfile?.studentNumber || app.internProfile?.user.email}{' '}
                </span>
              </div>
            </td>
            <td className="px-6 py-4">
              <div className="flex flex-col gap-0.5">
                <span>{formatDate(app.requestedStartDate)}</span>
                <span className="text-xs text-muted-foreground">
                  s.d. {formatDate(app.requestedEndDate)}
                </span>
              </div>
            </td>
            <td className="px-6 py-4">
              <StatusBadge status={app.status} />
            </td>
            <td className="px-6 py-4 text-right">
              <div className="flex items-center justify-end gap-1">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:bg-primary/10 hover:text-primary"
                      aria-label="Review pengajuan"
                      onClick={() => onSelectApplication(app.id)}
                    >
                      <Eye className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Review / Detail</TooltipContent>
                </Tooltip>

                {reviewable && (
                  <>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
                          aria-label="Setujui pengajuan"
                          onClick={() => onReviewApplication(app)}
                        >
                          <CheckCircle2 className="size-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Setujui</TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Tolak pengajuan"
                          onClick={() => onReviewApplication(app)}
                        >
                          <XCircle className="size-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Tolak</TooltipContent>
                    </Tooltip>
                  </>
                )}
              </div>
            </td>
          </tr>
        );
      })}
    </DataTableCard>
  );
}
