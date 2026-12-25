'use client';

import { Badge } from '@/components/atoms/badge';
import { cn } from '@/utils/classname';
import { getAttendanceMethodLabel } from '@/utils/iot-labels';
import { CreditCard, FileEdit, type LucideIcon, MapPin, ShieldCheck } from 'lucide-react';

export interface AttendanceMethodBadgeProps {
  /** Nilai metode dari BE: GPS | RFID | CORRECTION | MANUAL */
  method?: string | null;
  /** Label konteks opsional di depan nama kanal, misal "Masuk" atau "Pulang". */
  prefix?: string;
  className?: string;
}

interface MethodVisual {
  Icon: LucideIcon;
  toneClass: string;
}

const METHOD_VISUALS: Record<string, MethodVisual> = {
  GPS: {
    Icon: MapPin,
    toneClass:
      'border-sky-700/35 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-950/70 dark:text-sky-100',
  },
  RFID: {
    Icon: CreditCard,
    toneClass:
      'border-emerald-700/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/70 dark:text-emerald-100',
  },
  CORRECTION: {
    Icon: FileEdit,
    toneClass:
      'border-amber-600/40 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/70 dark:text-amber-100',
  },
  MANUAL: {
    Icon: ShieldCheck,
    toneClass:
      'border-slate-500/40 bg-slate-100 text-slate-900 dark:border-slate-500/40 dark:bg-slate-900 dark:text-slate-100',
  },
};

/**
 * AttendanceMethodBadge: penanda kanal presensi (GPS aplikasi, Kartu RFID, Koreksi, atau Manual).
 * Selalu memadukan warna kontras WCAG AA dengan ikon relevan dan teks eksplisit.
 */
export function AttendanceMethodBadge({ method, prefix, className }: AttendanceMethodBadgeProps) {
  if (!method) return null;
  const normalized = method.trim().toUpperCase();
  const label = getAttendanceMethodLabel(normalized);
  const visual = METHOD_VISUALS[normalized] ?? {
    Icon: ShieldCheck,
    toneClass: 'border-border bg-muted text-foreground',
  };
  const { Icon } = visual;

  return (
    <Badge
      variant="outline"
      className={cn(
        'inline-flex w-fit items-center gap-1 font-medium whitespace-nowrap',
        visual.toneClass,
        className,
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{prefix ? `${prefix}: ${label}` : label}</span>
    </Badge>
  );
}

export interface AttendanceMethodPairProps {
  checkInMethod?: string | null;
  checkOutMethod?: string | null;
  className?: string;
}

/**
 * Menampilkan penanda kanal masuk & pulang secara ringkas tanpa mengulang badge identik.
 */
export function AttendanceMethodPair({
  checkInMethod,
  checkOutMethod,
  className,
}: AttendanceMethodPairProps) {
  const inNorm = checkInMethod?.trim().toUpperCase() || null;
  const outNorm = checkOutMethod?.trim().toUpperCase() || null;

  if (!inNorm && !outNorm) return null;

  if (inNorm && outNorm && inNorm === outNorm) {
    return (
      <div className={cn('inline-flex flex-wrap items-center gap-1', className)}>
        <AttendanceMethodBadge method={inNorm} />
      </div>
    );
  }

  return (
    <div className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      {inNorm ? (
        <AttendanceMethodBadge prefix={outNorm ? 'Masuk' : undefined} method={inNorm} />
      ) : null}
      {outNorm ? <AttendanceMethodBadge prefix="Pulang" method={outNorm} /> : null}
    </div>
  );
}
