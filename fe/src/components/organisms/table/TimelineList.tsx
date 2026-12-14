'use client';

import { Card, CardContent } from '@/components/atoms/card';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { cn } from '@/utils/classname';
import type { LucideIcon } from 'lucide-react';

export type TimelineTone = 'default' | 'primary' | 'success' | 'warning' | 'destructive';

export interface TimelineItem {
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  timestamp?: React.ReactNode;
  badge?: React.ReactNode;
  meta?: React.ReactNode;
  icon?: LucideIcon;
  tone?: TimelineTone;
  action?: React.ReactNode;
}

export interface TimelineListProps {
  items: TimelineItem[];
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}

const TONE_CLASSES: Record<TimelineTone, string> = {
  default: 'border-border bg-muted text-muted-foreground',
  primary: 'border-primary/30 bg-primary/10 text-primary',
  success: 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  warning: 'border-amber-600/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  destructive: 'border-destructive/30 bg-destructive/10 text-destructive',
};

/**
 * TimelineList — daftar peristiwa kronologis responsif untuk log absensi & audit.
 */
export function TimelineList({
  items,
  emptyIcon,
  emptyTitle,
  emptyMessage = 'Belum ada riwayat aktivitas.',
  emptyAction,
  ariaLabel = 'Linimasa aktivitas',
  className,
}: TimelineListProps) {
  if (items.length === 0) {
    if (emptyIcon) {
      return (
        <Card className={cn('p-0', className)}>
          <TableEmptyState
            icon={emptyIcon}
            title={emptyTitle}
            message={emptyMessage}
            action={emptyAction}
          />
        </Card>
      );
    }

    return (
      <Card className={cn('p-4', className)}>
        <CardContent className="p-0 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </CardContent>
      </Card>
    );
  }

  return (
    <ol aria-label={ariaLabel} className={cn('flex flex-col gap-3', className)}>
      {items.map((item, idx) => {
        const Icon = item.icon;
        const toneClass = TONE_CLASSES[item.tone ?? 'default'];
        const isLast = idx === items.length - 1;

        return (
          <li key={item.id} className="relative flex items-stretch gap-3">
            <div className="flex flex-col items-center">
              <span
                aria-hidden="true"
                className={cn(
                  'mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border',
                  toneClass,
                )}
              >
                {Icon ? (
                  <Icon className="size-4" />
                ) : (
                  <span className="size-2 rounded-full bg-current" />
                )}
              </span>
              {!isLast ? (
                <span aria-hidden="true" className="mt-1.5 w-px flex-1 bg-border" />
              ) : null}
            </div>

            <div className="min-w-0 flex-1 rounded-xl border bg-card p-3.5 text-sm shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <span className="min-w-0 break-words font-semibold text-foreground">
                    {item.title}
                  </span>
                  {item.badge}
                </div>
                {item.timestamp ? (
                  <time className="shrink-0 text-xs text-muted-foreground">{item.timestamp}</time>
                ) : null}
              </div>

              {item.description ? (
                <p className="mt-1.5 min-w-0 break-words text-xs text-muted-foreground">
                  {item.description}
                </p>
              ) : null}

              {(item.meta || item.action) && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                  <div className="min-w-0 flex-1 break-words text-xs text-muted-foreground">
                    {item.meta}
                  </div>
                  {item.action ? <div className="shrink-0">{item.action}</div> : null}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
