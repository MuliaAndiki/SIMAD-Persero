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
import { FileSpreadsheet, Filter, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

export interface ExportQuickPreset {
  id: string;
  label: string;
  active?: boolean;
  onSelect: () => void;
}

export interface FilteredExcelExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  activeScopeSummary: string[];
  quickPresets?: ExportQuickPreset[];
  isExporting?: boolean;
  onConfirmExport: () => void | Promise<void>;
  children?: ReactNode;
}

/**
 * Dialog terstandar untuk memilih cakupan & filter ekspor Excel (.xlsx)
 * pada modul Laporan & Arsip Alumni HR Admin.
 */
export function FilteredExcelExportDialog({
  open,
  onOpenChange,
  title,
  description,
  activeScopeSummary,
  quickPresets,
  isExporting = false,
  onConfirmExport,
  children,
}: FilteredExcelExportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {quickPresets && quickPresets.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Pilihan Cepat Cakupan Ekspor
              </p>
              <div className="flex flex-wrap gap-2">
                {quickPresets.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    size="sm"
                    variant={preset.active ? 'default' : 'outline'}
                    onClick={preset.onSelect}
                    className="min-h-9 text-xs pointer-coarse:min-h-11"
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {children ? <div className="space-y-3 border-t pt-3">{children}</div> : null}

          <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Filter className="size-3.5 text-primary" />
              <span>Cakupan Data yang Akan Diekspor</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeScopeSummary.map((item) => (
                <Badge key={item} variant="secondary" className="text-xs font-medium">
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isExporting}
            className="min-h-10 w-full sm:w-auto pointer-coarse:min-h-11"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={() => void onConfirmExport()}
            disabled={isExporting}
            className="min-h-10 w-full gap-2 sm:w-auto pointer-coarse:min-h-11"
          >
            {isExporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4" />
            )}
            <span>{isExporting ? 'Menyiapkan File...' : 'Unduh Excel (.xlsx)'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
