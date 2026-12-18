'use client';

import { cn } from '@/utils/classname';
import { Eye, EyeOff } from 'lucide-react';

export interface PasswordToggleButtonProps {
  visible: boolean;
  onToggle: () => void;
  showLabel?: string;
  hideLabel?: string;
  variant?: 'icon-right' | 'inset';
  className?: string;
  iconClassName?: string;
}

const VARIANT_CLASSES: Record<NonNullable<PasswordToggleButtonProps['variant']>, string> = {
  'icon-right': '-mr-2 size-9 pointer-coarse:size-11',
  inset: 'absolute inset-y-0 right-0 h-full min-w-11 px-3 rounded-r-lg',
};

/**
 * Tombol toggle tampil/sembunyi kata sandi dengan kontras tinggi di light dan dark mode.
 */
export function PasswordToggleButton({
  visible,
  onToggle,
  showLabel = 'Tampilkan kata sandi',
  hideLabel = 'Sembunyikan kata sandi',
  variant = 'icon-right',
  className,
  iconClassName,
}: PasswordToggleButtonProps) {
  const label = visible ? hideLabel : showLabel;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={visible}
      title={label}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center rounded-md text-foreground hover:text-foreground/80 dark:text-white dark:hover:text-white/85 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {visible ? (
        <EyeOff className={cn('size-4', iconClassName)} aria-hidden="true" />
      ) : (
        <Eye className={cn('size-4', iconClassName)} aria-hidden="true" />
      )}
    </button>
  );
}
