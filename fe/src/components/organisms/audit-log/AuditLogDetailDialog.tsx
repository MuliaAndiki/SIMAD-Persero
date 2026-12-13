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
import type { AuditLogResponse } from '@/types/api/auditLog.types';
import { formatDate } from '@/utils/string.format';
import { AlertCircle, Loader2 } from 'lucide-react';

export interface AuditLogDetailDialogProps {
  log: AuditLogResponse | null;
  open?: boolean;
  isPending?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onClose: () => void;
}

/**
 * AuditLogDetailDialog — organism dialog detail audit log (JSON lama/baru).
 */
export function AuditLogDetailDialog({
  log,
  open,
  isPending = false,
  isError = false,
  errorMessage,
  onClose,
}: AuditLogDetailDialogProps) {
  const isOpen = open ?? Boolean(log);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        {isPending ? (
          <>
            <DialogHeader>
              <DialogTitle>Detail Audit Log</DialogTitle>
              <DialogDescription>Sedang mengambil detail catatan aktivitas...</DialogDescription>
            </DialogHeader>
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="min-h-9 w-full sm:w-auto pointer-coarse:min-h-11"
              >
                Tutup
              </Button>
            </DialogFooter>
          </>
        ) : isError ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertCircle className="size-5 shrink-0" />
                Gagal Memuat Detail Log
              </DialogTitle>
              <DialogDescription>
                {errorMessage || 'Terjadi kendala saat mengambil detail aktivitas.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="min-h-9 w-full sm:w-auto pointer-coarse:min-h-11"
              >
                Tutup
              </Button>
            </DialogFooter>
          </>
        ) : !log ? (
          <DialogHeader>
            <DialogTitle>Memuat detail...</DialogTitle>
          </DialogHeader>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Detail Audit Log</DialogTitle>
              <DialogDescription>
                {formatDate(log.createdAt)} · {log.user?.fullName ?? 'Sistem'}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Modul</span>
                  <Badge variant="secondary" className="w-fit">
                    {log.module}
                  </Badge>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Aksi</span>
                  <span className="font-medium break-words">{log.action}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Tabel</span>
                  <span className="font-medium break-words">{log.tableName}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Record ID</span>
                  <span className="font-mono text-xs break-all">{log.recordId}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">IP Address</span>
                  <span className="font-medium break-all">{log.ipAddress ?? '-'}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">User Agent</span>
                  <span className="text-xs break-words">{log.userAgent ?? '-'}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Data Lama</span>
                  <pre className="max-h-56 overflow-auto rounded-lg border bg-muted/40 p-3 text-xs">
                    {log.oldData ? JSON.stringify(log.oldData, null, 2) : '(kosong)'}
                  </pre>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Data Baru</span>
                  <pre className="max-h-56 overflow-auto rounded-lg border bg-muted/40 p-3 text-xs">
                    {log.newData ? JSON.stringify(log.newData, null, 2) : '(kosong)'}
                  </pre>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="min-h-9 w-full sm:w-auto pointer-coarse:min-h-11"
              >
                Tutup
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
