'use client';

import { Button } from '@/components/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { cn } from '@/utils/classname';
import { Loader2 } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';

export interface FormDialogShellProps {
  open: boolean;
  title: string;
  description?: string;
  isEdit?: boolean;
  isSaving?: boolean;
  canSubmit?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * FormDialogShell — wrapper reusable untuk komponen dialog form di SIMAD.
 * Menggunakan layout flex vertikal (header tetap, body scrollable, footer statis)
 * agar footer tidak pernah menutupi atau memotong input di bagian bawah form.
 */
export function FormDialogShell({
  open,
  title,
  description,
  isEdit = false,
  isSaving = false,
  canSubmit = true,
  submitLabel,
  cancelLabel = 'Batal',
  onClose,
  onSubmit,
  children,
  maxWidthClass = 'sm:max-w-md',
}: FormDialogShellProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || isSaving) return;
    void onSubmit();
  };

  const defaultSubmitLabel = isEdit ? 'Simpan Perubahan' : 'Simpan';
  const effectiveSubmitLabel = isSaving ? 'Menyimpan...' : (submitLabel ?? defaultSubmitLabel);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isSaving) onClose();
      }}
    >
      <DialogContent
        className={cn(
          'flex max-h-[90dvh] flex-col gap-0 overflow-hidden bg-background p-0 sm:p-0',
          maxWidthClass,
        )}
      >
        <DialogHeader className="shrink-0 border-b px-4 pt-4 pb-3 pr-12 sm:px-6 sm:pt-5 sm:pb-4">
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-6">
            {children}
          </div>
          <DialogFooter className="shrink-0 border-t bg-background px-4 py-3 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-9 pointer-coarse:min-h-11 cursor-pointer"
            >
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              disabled={isSaving || !canSubmit}
              className="min-h-9 pointer-coarse:min-h-11 cursor-pointer"
            >
              {isSaving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              {effectiveSubmitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
