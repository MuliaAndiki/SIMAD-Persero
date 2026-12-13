'use client';

import { Card } from '@/components/atoms/card';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { cn } from '@/utils/classname';
import type { LucideIcon } from 'lucide-react';

export type ResponsiveTableBreakpoint = '2xl' | '3xl' | '4xl' | '5xl' | 'wide';
export type ResponsiveCardColumns = 1 | 2;

export interface ResponsiveDataViewProps<T> {
  /** Data terfilter & terpaginasi dari container (single source of truth). */
  rows: T[];
  /** Ekstraktor key unik untuk setiap baris/kartu. */
  rowKey: (row: T) => string;
  /** Presenter desktop penuh (umumnya DataTableCard tanpa footer agar paginasi tidak ganda). */
  desktop: React.ReactNode;
  /** Presenter ringkas (DataCard, Timeline, dll.) untuk lebar kontainer di bawah threshold. */
  renderCard: (row: T, index: number) => React.ReactNode;
  /** Header ringkas untuk mode kartu/list di bawah threshold tabel. */
  compactHeader?: {
    title: React.ReactNode;
    description?: React.ReactNode;
    action?: React.ReactNode;
  };
  /** Ambang lebar @container/main tempat presenter beralih ke tabel desktop (default: 'wide' = 60rem / 960px). */
  tableBreakpoint?: ResponsiveTableBreakpoint;
  /** Jumlah kolom grid kartu di tablet (@2xl/main >= 672px, default: 2). */
  compactColumns?: ResponsiveCardColumns;
  /** Empty state untuk mode ringkas ketika rows kosong. */
  emptyState?: {
    icon: LucideIcon;
    title?: string;
    message: string;
    action?: React.ReactNode;
  };
  /** Pagination bersama (dirender sekali saja di bawah presenter aktif saat rows > 0). */
  pagination?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}

const TABLE_BREAKPOINT_CLASSES: Record<
  ResponsiveTableBreakpoint,
  { desktop: string; compact: string }
> = {
  '2xl': { desktop: 'hidden @2xl/main:block', compact: 'flex flex-col gap-3 @2xl/main:hidden' },
  '3xl': { desktop: 'hidden @3xl/main:block', compact: 'flex flex-col gap-3 @3xl/main:hidden' },
  '4xl': { desktop: 'hidden @4xl/main:block', compact: 'flex flex-col gap-3 @4xl/main:hidden' },
  '5xl': { desktop: 'hidden @5xl/main:block', compact: 'flex flex-col gap-3 @5xl/main:hidden' },
  wide: { desktop: 'hidden @wide/main:block', compact: 'flex flex-col gap-3 @wide/main:hidden' },
};

const COMPACT_GRID_CLASSES: Record<ResponsiveCardColumns, string> = {
  1: 'grid grid-cols-1 gap-3',
  2: 'grid grid-cols-1 gap-3 @2xl/main:grid-cols-2',
};

/**
 * ResponsiveDataView — pemisah presenter desktop & compact berbasis @container/main.
 * Container tetap memegang query, filter, sort, mutasi, dan pagination agar tidak ada
 * duplikasi fetch maupun perbedaan hasil antara desktop, tablet, dan mobile.
 */
export function ResponsiveDataView<T>({
  rows,
  rowKey,
  desktop,
  renderCard,
  compactHeader,
  tableBreakpoint = 'wide',
  compactColumns = 2,
  emptyState,
  pagination,
  ariaLabel = 'Daftar data',
  className,
}: ResponsiveDataViewProps<T>) {
  const bpClasses = TABLE_BREAKPOINT_CLASSES[tableBreakpoint];
  const gridClass = COMPACT_GRID_CLASSES[compactColumns];

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className={bpClasses.desktop}>{desktop}</div>

      <div className={bpClasses.compact}>
        {compactHeader ? (
          <div className="flex flex-wrap items-start justify-between gap-2 px-0.5">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h2 className="text-base font-semibold text-foreground">{compactHeader.title}</h2>
              {compactHeader.description ? (
                <p className="text-xs text-muted-foreground">{compactHeader.description}</p>
              ) : null}
            </div>
            {compactHeader.action ? <div className="shrink-0">{compactHeader.action}</div> : null}
          </div>
        ) : null}

        {rows.length === 0 ? (
          emptyState ? (
            <Card className="p-0">
              <TableEmptyState
                icon={emptyState.icon}
                title={emptyState.title}
                message={emptyState.message}
                action={emptyState.action}
              />
            </Card>
          ) : null
        ) : (
          <ul aria-label={ariaLabel} className={gridClass}>
            {rows.map((row, index) => (
              <li key={rowKey(row)} className="min-w-0">
                {renderCard(row, index)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {rows.length > 0 && pagination ? (
        <div className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm [&>*:first-child]:border-t-0">
          {pagination}
        </div>
      ) : null}
    </div>
  );
}
