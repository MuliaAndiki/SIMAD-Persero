'use client';

import type { DocAudience, DocCategoryGroup } from '@/lib/docs/schema';
import { AUDIENCE_LABEL } from '@/lib/docs/schema';
import { Menu, X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { DocsSearchDialog } from './DocsSearchDialog';
import { DocsSidebar } from './DocsSidebar';

interface DocsShellProps {
  audience: DocAudience;
  groups: DocCategoryGroup[];
  showInternSwitch?: boolean;
  toc?: ReactNode;
  embeddedInApp?: boolean;
  children: ReactNode;
}

export function DocsShell({
  audience,
  groups,
  showInternSwitch = false,
  toc,
  embeddedInApp = false,
  children,
}: DocsShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  return (
    <div
      className={
        embeddedInApp
          ? 'mx-auto w-full max-w-7xl'
          : 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-24 pb-16'
      }
    >
      {/* Bar navigasi mobile & tablet (<1024px) */}
      <div className="mb-5 flex items-center justify-between gap-2 border-b border-border pb-3 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-expanded={drawerOpen}
          aria-controls="docs-mobile-drawer"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary cursor-pointer"
        >
          <Menu className="size-4 shrink-0" aria-hidden="true" />
          <span>Menu {AUDIENCE_LABEL[audience]}</span>
        </button>

        <DocsSearchDialog audience={audience} compact />
      </div>

      {/* Drawer mobile/tablet */}
      {drawerOpen && (
        <dialog
          open
          id="docs-mobile-drawer"
          aria-modal="true"
          aria-label={`Menu Panduan ${AUDIENCE_LABEL[audience]}`}
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none bg-transparent p-0 lg:hidden"
        >
          <button
            type="button"
            tabIndex={-1}
            className="fixed inset-0 cursor-default border-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup latar menu panduan"
          />
          <div className="relative z-10 flex h-full w-[min(86vw,320px)] flex-col overflow-y-auto border-r border-border bg-background p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu panduan"
                className="flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-muted cursor-pointer"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <DocsSidebar
              audience={audience}
              groups={groups}
              showInternSwitch={showInternSwitch}
              onNavigate={() => setDrawerOpen(false)}
            />
          </div>
        </dialog>
      )}

      <div className="flex items-start gap-8 xl:gap-10">
        {/* Sidebar desktop sticky */}
        <aside
          aria-label={`Sidebar Panduan ${AUDIENCE_LABEL[audience]}`}
          className={
            embeddedInApp
              ? 'hidden lg:block sticky top-24 max-h-[calc(100vh-7rem)] w-64 shrink-0 overflow-y-auto pr-2'
              : 'hidden lg:block sticky top-24 max-h-[calc(100vh-7rem)] w-64 shrink-0 overflow-y-auto pr-2'
          }
        >
          <DocsSidebar audience={audience} groups={groups} showInternSwitch={showInternSwitch} />
        </aside>

        {/* Konten utama */}
        <main className="min-w-0 flex-1 max-w-3xl">{children}</main>

        {/* TOC kanan (desktop xl+) */}
        {toc}
      </div>
    </div>
  );
}
