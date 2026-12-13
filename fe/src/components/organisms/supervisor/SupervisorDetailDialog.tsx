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
import { SupervisorAssignmentsTable } from '@/components/organisms/table/SupervisorAssignmentsTable';
import type { SupervisorDetailResponse } from '@/types/api/supervisor.types';
import { UserPlus, Users } from 'lucide-react';

export interface SupervisorDetailDialogProps {
  open: boolean;
  supervisor: SupervisorDetailResponse | null;
  isDetailPending: boolean;
  isRemoving: boolean;
  onOpenAssign: () => void;
  onClose: () => void;
  onRemoveAssignment: (assignmentId: string) => void | Promise<void>;
}

/**
 * SupervisorDetailDialog — organism dialog detail supervisor + daftar
 * penugasan intern. Presentasi murni; state & handler dari container.
 */
export function SupervisorDetailDialog({
  open,
  supervisor,
  isDetailPending,
  isRemoving,
  onOpenAssign,
  onClose,
  onRemoveAssignment,
}: SupervisorDetailDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isRemoving) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        {!supervisor || isDetailPending ? (
          <DialogHeader>
            <DialogTitle>Memuat detail…</DialogTitle>
          </DialogHeader>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Detail Mentor</DialogTitle>
              <DialogDescription className="break-all">
                {supervisor.fullName} · {supervisor.email}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Status</span>
                  <Badge variant={supervisor.isActive ? 'default' : 'secondary'} className="w-fit">
                    {supervisor.isActive ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Bimbingan Aktif</span>
                  <span className="font-medium tabular-nums">
                    {supervisor.activeAssignmentsCount}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Total Penugasan</span>
                  <span className="font-medium tabular-nums">{supervisor.assignments.length}</span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Magang Bimbingan</h3>
                  <Button
                    type="button"
                    size="sm"
                    onClick={onOpenAssign}
                    className="min-h-9 w-full sm:w-auto pointer-coarse:min-h-11"
                  >
                    <UserPlus className="size-4" />
                    Tetapkan Magang
                  </Button>
                </div>

                {supervisor.assignments.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-8 text-center">
                    <Users className="size-6 text-muted-foreground/50" />
                    <p className="text-sm text-muted-foreground">
                      Belum ada magang yang dibimbing mentor ini.
                    </p>
                  </div>
                ) : (
                  <SupervisorAssignmentsTable
                    assignments={supervisor.assignments}
                    isRemoving={isRemoving}
                    onRemoveAssignment={onRemoveAssignment}
                  />
                )}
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
