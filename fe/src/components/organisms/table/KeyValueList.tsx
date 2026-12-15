'use client';

import { cn } from '@/utils/classname';

export interface KeyValueItem {
  key?: string;
  label: React.ReactNode;
  value: React.ReactNode;
  fallback?: string;
  spanFull?: boolean;
  className?: string;
}

export interface KeyValueListProps {
  items: KeyValueItem[];
  columns?: 1 | 2;
  className?: string;
}

/**
 * KeyValueList — daftar pasangan label-nilai responsif dengan anti-overflow.
 * Menggunakan container query (@[280px]/kv) agar otomatis 1 kolom di kartu sangat sempit
 * (<280px) dan 2 kolom pada mobile modern (360-430px) maupun tablet/desktop.
 */
export function KeyValueList({ items, columns = 2, className }: KeyValueListProps) {
  if (items.length === 0) return null;

  return (
    <div className={cn('@container/kv min-w-0', className)}>
      <dl
        className={cn(
          'grid grid-cols-1 gap-x-4 gap-y-2.5',
          columns === 2 && '@[280px]/kv:grid-cols-2',
        )}
      >
        {items.map((item, idx) => {
          const hasValue = item.value !== undefined && item.value !== null && item.value !== '';
          const itemKey =
            item.key ?? (typeof item.label === 'string' ? `${item.label}-${idx}` : `kv-${idx}`);

          return (
            <div
              key={itemKey}
              className={cn(
                'flex min-w-0 flex-col gap-0.5',
                item.spanFull && columns === 2 && '@[280px]/kv:col-span-2',
                item.className,
              )}
            >
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="min-w-0 break-words text-sm font-medium text-foreground">
                {hasValue ? item.value : (item.fallback ?? '-')}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
