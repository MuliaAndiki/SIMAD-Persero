'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import type { AttendanceCorrectionItem } from '@/types/api/correction.types';
import { getCorrectionStatusLabel, getCorrectionTypeLabel } from '@/utils/correction-labels';
import { formatTime } from '@/utils/string.format';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  Loader2,
  XCircle,
} from 'lucide-react';

export interface CorrectionStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  correction: AttendanceCorrectionItem | null;
  attendanceDate?: string | null;
  isCancelling?: boolean;
  /** Mengembalikan `true` jika pengajuan benar-benar dibatalkan. */
  onCancel?: (correctionId: string) => Promise<boolean>;
  onResubmit?: () => void;
}

function formatLongDate(value?: string | null): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function StatusBadge({ status }: { status: string }) {
  const label = getCorrectionStatusLabel(status);
  switch (status) {
    case 'APPROVED':
      return (
        <Badge variant="default" className="bg-emerald-600 text-white hover:bg-emerald-700">
          <CheckCircle2 className="mr-1 size-3" />
          {label}
        </Badge>
      );
    case 'REJECTED':
      return (
        <Badge variant="destructive">
          <XCircle className="mr-1 size-3" />
          {label}
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge variant="outline" className="text-muted-foreground">
          {label}
        </Badge>
      );
    default:
      return (
        <Badge
          variant="secondary"
          className="bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
        >
          <Clock className="mr-1 size-3" />
          {label}
        </Badge>
      );
  }
}

export function CorrectionStatusDialog({
  open,
  onOpenChange,
  correction,
  attendanceDate,
  isCancelling = false,
  onCancel,
  onResubmit,
}: CorrectionStatusDialogProps) {
  if (!correction) return null;

  const targetDate = attendanceDate ?? correction.attendance?.attendanceDate;

  const handleCancelClick = async () => {
    if (!onCancel) return;
    const cancelled = await onCancel(correction.id);
    if (cancelled) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle>Status Pengajuan Koreksi</DialogTitle>
            <StatusBadge status={correction.status} />
          </div>
          <DialogDescription>{formatLongDate(targetDate)}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3.5 py-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
            <span className="text-xs text-muted-foreground">Jenis Koreksi</span>
            <Badge variant="outline" className="text-xs font-medium">
              {getCorrectionTypeLabel(correction.correctionType)}
            </Badge>
          </div>

          {(correction.requestedCheckIn || correction.requestedCheckOut) && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {correction.requestedCheckIn && (
                <div className="flex flex-col gap-0.5 rounded-lg border p-2.5">
                  <span className="text-[11px] text-muted-foreground">Jam Masuk Diminta</span>
                  <span className="font-semibold">{formatTime(correction.requestedCheckIn)}</span>
                </div>
              )}
              {correction.requestedCheckOut && (
                <div className="flex flex-col gap-0.5 rounded-lg border p-2.5">
                  <span className="text-[11px] text-muted-foreground">Jam Pulang Diminta</span>
                  <span className="font-semibold">{formatTime(correction.requestedCheckOut)}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Alasan Pengajuan</span>
            <p className="rounded-lg bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
              {correction.reason}
            </p>
          </div>

          {correction.evidenceFile && (
            <a
              href={correction.evidenceFile.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-w-0 items-center gap-1.5 break-all text-xs font-medium text-primary hover:underline"
            >
              <ExternalLink className="size-3.5" />
              Lihat Bukti Pendukung ({correction.evidenceFile.originalName})
            </a>
          )}

          {correction.supervisorNotes && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-xs">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-destructive">
                  Catatan Mentor
                  {correction.reviewedBy?.fullName ? ` (${correction.reviewedBy.fullName})` : ''}
                </span>
                <p className="text-foreground/90">{correction.supervisorNotes}</p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
          {correction.status === 'PENDING' && onCancel && (
            <Button
              type="button"
              variant="outline"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={handleCancelClick}
              disabled={isCancelling}
            >
              {isCancelling && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Batalkan Pengajuan
            </Button>
          )}
          {correction.status === 'REJECTED' && onResubmit && (
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onResubmit();
              }}
            >
              <FileEdit className="mr-1.5 size-3.5" />
              Ajukan Ulang
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={isCancelling}
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
