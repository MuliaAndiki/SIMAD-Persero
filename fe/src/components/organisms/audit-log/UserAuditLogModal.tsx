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
import { useApi } from '@/hooks/useService/useApi';
import type { AuditLogResponse } from '@/types/api/auditLog.types';
import { formatDate } from '@/utils/string.format';
import { Activity, History, Loader2, ShieldAlert } from 'lucide-react';

export interface UserAuditLogModalProps {
  open: boolean;
  userId: string | null;
  userName?: string;
  onClose: () => void;
  logs?: AuditLogResponse[];
  isPending?: boolean;
}

export function UserAuditLogModal({
  open,
  userId,
  userName,
  onClose,
  logs: propLogs,
  isPending: propIsPending,
}: UserAuditLogModalProps) {
  const api = useApi();
  const queryEnabled = Boolean(open && userId && propLogs === undefined);
  const userActivity = api.auditLog.query.userActivity({ userId: userId ?? '' }, undefined, {
    enabled: queryEnabled,
  });

  const logs = propLogs ?? userActivity.data ?? [];
  const isPending = propIsPending ?? (queryEnabled ? userActivity.isPending : false);

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="size-5 shrink-0 text-primary" />
            <span>Log Aktivitas Pengguna</span>
          </DialogTitle>
          <DialogDescription>
            Riwayat jejak aktivitas pengguna{' '}
            <span className="font-semibold text-foreground">{userName ?? 'Pengguna'}</span> pada
            sistem.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-96 overflow-y-auto py-2 pr-1">
          {isPending ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : logs.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border bg-muted/20 p-4 text-sm text-muted-foreground">
              <ShieldAlert className="size-4 shrink-0 text-amber-500" />
              <span>Belum ada riwayat aktivitas tercatat untuk pengguna ini.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-1.5 rounded-lg border bg-card p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        {log.module}
                      </Badge>
                      <span className="font-semibold text-foreground break-words">
                        {log.action}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(log.createdAt)}
                    </span>
                  </div>
                  {log.tableName && (
                    <p className="flex min-w-0 items-start gap-1.5 text-xs text-muted-foreground">
                      <Activity className="mt-0.5 size-3 shrink-0 text-primary" />
                      <span className="min-w-0 break-all">
                        Tabel: {log.tableName} (ID: {log.recordId})
                      </span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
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
      </DialogContent>
    </Dialog>
  );
}
