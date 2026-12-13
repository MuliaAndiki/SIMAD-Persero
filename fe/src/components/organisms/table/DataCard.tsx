'use client';

import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/atoms/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/atoms/sheet';
import { type KeyValueItem, KeyValueList } from '@/components/organisms/table/KeyValueList';
import type { RowActionItem } from '@/components/organisms/table/RowActionsMenu';
import { cn } from '@/utils/classname';
import { MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export interface DataCardProps {
  /** Judul utama baris/entitas (misal nama peserta atau judul pengajuan). */
  title: React.ReactNode;
  /** Keterangan sekunder di bawah judul (misal NIM, email, atau nomor pengajuan). */
  subtitle?: React.ReactNode;
  /** Badge status di sudut kanan atas header kartu. */
  badge?: React.ReactNode;
  /** Pasangan key-value ringkas (2-4 field terpenting). */
  fields?: KeyValueItem[];
  /** Konten kustom tambahan di badan kartu bila diperlukan. */
  children?: React.ReactNode;
  /** Daftar aksi yang sama dengan RowActionsMenu di tabel desktop. */
  menuItems?: RowActionItem[];
  /** Label tombol pemicu sheet aksi ketika item lebih dari 1. */
  menuLabel?: string;
  /** Aksi utama tambahan di footer kartu. */
  primaryAction?: React.ReactNode;
  className?: string;
}

function renderSingleAction(item: RowActionItem) {
  const Icon = item.icon;
  const content = (
    <>
      {Icon ? <Icon className="size-4 shrink-0" /> : null}
      <span>{item.label}</span>
    </>
  );

  if (item.href) {
    return (
      <Button
        key={item.key}
        asChild
        variant={item.variant === 'destructive' ? 'destructive' : 'outline'}
        size="sm"
        className="min-h-11 gap-2"
        disabled={item.disabled}
      >
        <Link href={item.href}>{content}</Link>
      </Button>
    );
  }

  return (
    <Button
      key={item.key}
      type="button"
      variant={item.variant === 'destructive' ? 'destructive' : 'outline'}
      size="sm"
      className="min-h-11 gap-2"
      disabled={item.disabled}
      onClick={item.onSelect}
    >
      {content}
    </Button>
  );
}

/**
 * DataCard — presenter kartu ringkas standar untuk mobile & tablet.
 * Berbagi kontrak RowActionItem[] dengan RowActionsMenu agar aturan aksi
 * tidak pernah terduplikasi antara tabel desktop dan daftar kartu.
 */
export function DataCard({
  title,
  subtitle,
  badge,
  fields,
  children,
  menuItems,
  menuLabel = 'Kelola',
  primaryAction,
  className,
}: DataCardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const visibleItems = (menuItems ?? []).filter((item) => !item.hidden);
  const singleDirectAction =
    !primaryAction && visibleItems.length === 1 ? visibleItems[0] : undefined;
  const hasFooter = Boolean(primaryAction || visibleItems.length > 0);

  const handleSelectSheetItem = (item: RowActionItem) => {
    setSheetOpen(false);
    // Tunggu sheet mulai menutup agar dialog/konfirmasi berikutnya tidak bentrok dengan focus trap Radix Sheet.
    window.setTimeout(() => {
      item.onSelect?.();
    }, 120);
  };

  return (
    <>
      <Card className={cn('gap-3 p-4', className)}>
        <CardHeader className="p-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="min-w-0 break-words text-sm font-semibold text-foreground">
                {title}
              </div>
              {subtitle ? (
                <div className="min-w-0 break-words text-xs text-muted-foreground">{subtitle}</div>
              ) : null}
            </div>
            {badge ? <div className="shrink-0">{badge}</div> : null}
          </div>
        </CardHeader>

        {(fields && fields.length > 0) || children ? (
          <CardContent className="flex flex-col gap-3 p-0 pt-1">
            {fields && fields.length > 0 ? <KeyValueList items={fields} /> : null}
            {children}
          </CardContent>
        ) : null}

        {hasFooter ? (
          <CardFooter className="flex flex-wrap items-center justify-end gap-2 border-t p-0 pt-3">
            {primaryAction}
            {singleDirectAction ? (
              renderSingleAction(singleDirectAction)
            ) : visibleItems.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 gap-2"
                onClick={() => setSheetOpen(true)}
              >
                <MoreHorizontal className="size-4" />
                <span>{menuLabel}</span>
              </Button>
            ) : null}
          </CardFooter>
        ) : null}
      </Card>

      {visibleItems.length > 0 && !singleDirectAction ? (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-6 pt-5">
            <SheetHeader className="p-0 pb-3 text-left">
              <SheetTitle className="min-w-0 break-words text-base">{title}</SheetTitle>
              {subtitle ? (
                <SheetDescription className="min-w-0 break-words text-xs">
                  {subtitle}
                </SheetDescription>
              ) : (
                <SheetDescription className="text-xs">
                  Pilih tindakan yang ingin dijalankan.
                </SheetDescription>
              )}
            </SheetHeader>

            <div className="flex flex-col gap-1.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isDestructive = item.variant === 'destructive';
                const rowClassName = cn(
                  'min-h-12 w-full justify-start gap-3 px-3 text-sm font-medium',
                  isDestructive &&
                    'text-destructive hover:bg-destructive/10 hover:text-destructive',
                );

                if (item.href) {
                  return (
                    <Button
                      key={item.key}
                      asChild
                      variant="ghost"
                      className={rowClassName}
                      disabled={item.disabled}
                    >
                      <Link href={item.href} onClick={() => setSheetOpen(false)}>
                        {Icon ? <Icon className="size-4 shrink-0" /> : null}
                        <span>{item.label}</span>
                      </Link>
                    </Button>
                  );
                }

                return (
                  <Button
                    key={item.key}
                    type="button"
                    variant="ghost"
                    className={rowClassName}
                    disabled={item.disabled}
                    onClick={() => handleSelectSheetItem(item)}
                  >
                    {Icon ? <Icon className="size-4 shrink-0" /> : null}
                    <span>{item.label}</span>
                  </Button>
                );
              })}
            </div>
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}
