'use client';

import Image from 'next/image';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import type { ModalProps } from '@/types/ui';

const iconMap = {
  success: '/images/artis/succes.webp',
  error: '/images/artis/error.webp',
  warning: '/images/artis/warning.webp',
  info: '/images/artis/info.webp',
  question: '/images/artis/question.webp',
} as const;

interface AlertModalInternalProps extends ModalProps {
  open: boolean;
  setOpen: (v: boolean) => void;
  cancelText?: string;
  onCancel?: () => void;
}

export function AlertModal({
  open,
  setOpen,
  title,
  deskripsi,
  icon = 'info',
  confirmButtonText = 'OK',
  confirmButtonColor = 'bg-primary',
  cancelText,
  onConfirm,
  onCancel,
}: AlertModalInternalProps) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-sm text-center [&>button]:hidden">
        <DialogHeader className="gap-2">
          <Image
            src={iconMap[icon]}
            alt={icon}
            width={100}
            height={100}
            className="mx-auto rounded-full"
          />

          <DialogTitle className="text-center text-lg font-bold text-foreground">
            {title}
          </DialogTitle>
          <DialogDescription className="text-center justify-center font-semibold text-foreground/90 dark:text-gray-200">
            {deskripsi}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-center">
          {cancelText && (
            <button
              type="button"
              onClick={() => {
                onCancel?.();
                setOpen(false);
              }}
              className="min-h-10 pointer-coarse:min-h-11 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onConfirm?.();
              setOpen(false);
            }}
            className={`${confirmButtonColor} min-h-10 pointer-coarse:min-h-11 text-white font-semibold px-4 py-2 rounded-md text-sm`}
          >
            {confirmButtonText}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
