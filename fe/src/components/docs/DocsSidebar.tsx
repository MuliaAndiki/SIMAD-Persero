'use client';

import type { DocAudience, DocCategoryGroup } from '@/lib/docs/schema';
import { AUDIENCE_BASE_PATH, AUDIENCE_LABEL } from '@/lib/docs/schema';
import { cn } from '@/utils/classname';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DocsSearchDialog } from './DocsSearchDialog';

interface DocsSidebarProps {
  audience: DocAudience;
  groups: DocCategoryGroup[];
  showInternSwitch?: boolean;
  onNavigate?: () => void;
}

export function DocsSidebar({
  audience,
  groups,
  showInternSwitch = false,
  onNavigate,
}: DocsSidebarProps) {
  const pathname = usePathname();
  const basePath = AUDIENCE_BASE_PATH[audience];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          href={basePath}
          onClick={onNavigate}
          className="inline-flex items-center gap-2 text-sm font-bold text-foreground hover:text-primary transition-colors"
        >
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
            <BookOpen className="size-4" aria-hidden="true" />
          </span>
          <span>Panduan {AUDIENCE_LABEL[audience]}</span>
        </Link>
        <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
          {audience === 'candidate'
            ? 'Panduan publik mulai dari registrasi hingga hasil seleksi.'
            : 'Panduan operasional untuk peserta magang aktif dan alumni.'}
        </p>
      </div>

      <DocsSearchDialog audience={audience} />

      <nav aria-label={`Navigasi kategori ${AUDIENCE_LABEL[audience]}`} className="space-y-5">
        {groups.map((group) => (
          <div key={group.category}>
            <p className="mb-1.5 px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {group.category}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <li key={item.slug}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex min-h-10 lg:min-h-9 items-center rounded-lg px-2.5 py-1.5 text-sm leading-snug transition-colors',
                        isActive
                          ? 'bg-primary/12 font-semibold text-primary'
                          : 'text-foreground/85 hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {item.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {audience === 'intern' && (
        <div className="border-t border-border pt-4 space-y-1.5">
          <Link
            href="/intern/guide"
            onClick={onNavigate}
            className="flex min-h-10 items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary transition-colors"
          >
            <span>Video &amp; Pengumuman</span>
            <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            href="/panduan"
            onClick={onNavigate}
            className="flex min-h-10 items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <span>Panduan Calon Peserta</span>
            <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      )}

      {audience === 'candidate' && showInternSwitch && (
        <div className="border-t border-border pt-4">
          <Link
            href="/intern/guide/docs"
            onClick={onNavigate}
            className="flex min-h-10 items-center justify-between rounded-lg border border-primary/30 bg-primary/8 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/12 transition-colors"
          >
            <span>Buka Panduan Peserta</span>
            <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
