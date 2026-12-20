'use client';

import type { DocHeading } from '@/lib/docs/schema';
import { cn } from '@/utils/classname';
import { ChevronDown, ListTree } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface DocsTocProps {
  headings: DocHeading[];
  variant: 'desktop' | 'mobile';
}

export function DocsToc({ headings, variant }: DocsTocProps) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? '');
  const navContainerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (variant !== 'desktop' || headings.length === 0) return;

    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const syncFromScroll = () => {
      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight - scrollBottom <= 40) {
        const last = elements[elements.length - 1];
        if (last?.id) {
          setActiveId(last.id);
          return;
        }
      }

      let current = elements[0]?.id ?? '';
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= 130) {
          current = el.id;
        } else {
          break;
        }
      }
      if (current) setActiveId(current);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: [0, 1] },
    );

    for (const el of elements) observer.observe(el);
    window.addEventListener('scroll', syncFromScroll, { passive: true });
    syncFromScroll();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', syncFromScroll);
    };
  }, [headings, variant]);

  useEffect(() => {
    if (variant !== 'desktop' || !activeId || !navContainerRef.current) return;
    const container = navContainerRef.current;
    const activeLink = container.querySelector<HTMLElement>(`a[href="#${CSS.escape(activeId)}"]`);
    if (!activeLink) return;
    const containerRect = container.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    if (linkRect.top < containerRect.top + 16 || linkRect.bottom > containerRect.bottom - 16) {
      activeLink.scrollIntoView({ block: 'nearest' });
    }
  }, [activeId, variant]);

  if (headings.length < 2) return null;

  if (variant === 'mobile') {
    return (
      <details className="mb-6 rounded-xl border border-border bg-card xl:hidden group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2.5 text-sm font-semibold text-foreground select-none">
          <span className="inline-flex items-center gap-2">
            <ListTree className="size-4 text-primary" aria-hidden="true" />
            Daftar Isi
          </span>
          <ChevronDown
            className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <ul className="border-t border-border px-4 py-2.5 space-y-1">
          {headings.map((h) => (
            <li key={h.id} className={h.level === 3 ? 'pl-4' : ''}>
              <a
                href={`#${h.id}`}
                className="flex min-h-9 items-center text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                {h.text}
              </a>
            </li>
          ))}
        </ul>
      </details>
    );
  }

  return (
    <aside
      ref={navContainerRef}
      className="hidden xl:block sticky top-24 self-start max-h-[calc(100vh-7rem)] w-56 shrink-0 overflow-y-auto pr-1"
      aria-label="Daftar isi halaman"
    >
      <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
        <ListTree className="size-3.5 text-primary" aria-hidden="true" />
        Daftar Isi
      </p>
      <ul className="border-l border-border space-y-1">
        {headings.map((h) => {
          const isActive = activeId === h.id;
          return (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                className={cn(
                  '-ml-px block border-l-2 py-1 text-xs leading-snug transition-colors',
                  h.level === 3 ? 'pl-5' : 'pl-3',
                  isActive
                    ? 'border-primary font-semibold text-primary'
                    : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
                )}
              >
                {h.text}
              </a>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
