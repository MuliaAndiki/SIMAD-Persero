import { cn } from '@/utils/classname';
import { AlertTriangle, Info, Lightbulb } from 'lucide-react';
import Link from 'next/link';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

interface CalloutProps {
  type?: 'info' | 'tip' | 'warning';
  title?: string;
  children: ReactNode;
}

const CALLOUT_STYLES = {
  info: {
    container: 'border-primary/35 bg-primary/8 text-foreground',
    iconWrap: 'text-primary',
    title: 'text-primary',
    defaultTitle: 'Informasi',
    Icon: Info,
  },
  tip: {
    container: 'border-success/35 bg-success/8 text-foreground',
    iconWrap: 'text-success',
    title: 'text-success',
    defaultTitle: 'Tips',
    Icon: Lightbulb,
  },
  warning: {
    container: 'border-warning/60 bg-warning/15 text-foreground dark:bg-warning/10',
    iconWrap: 'text-amber-700 dark:text-warning',
    title: 'text-amber-800 dark:text-warning',
    defaultTitle: 'Perhatian',
    Icon: AlertTriangle,
  },
} as const;

export function Callout({ type = 'info', title, children }: CalloutProps) {
  const cfg = CALLOUT_STYLES[type] ?? CALLOUT_STYLES.info;
  const Icon = cfg.Icon;

  return (
    <aside
      role="note"
      className={cn('my-5 flex gap-3 rounded-xl border p-4 text-sm leading-relaxed', cfg.container)}
    >
      <Icon className={cn('mt-0.5 size-5 shrink-0', cfg.iconWrap)} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className={cn('font-semibold leading-snug', cfg.title)}>{title ?? cfg.defaultTitle}</p>
        <div className="text-foreground/90 [&>p]:my-1.5 [&>p:last-child]:mb-0 [&>ul]:my-1.5">
          {children}
        </div>
      </div>
    </aside>
  );
}

export function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="my-6 ml-3 space-y-5 border-l-2 border-primary/25 pl-6 [counter-reset:doc-step]">
      {children}
    </ol>
  );
}

export function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="relative [counter-increment:doc-step] list-none">
      <span
        aria-hidden="true"
        className="absolute -left-[37px] top-0 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-xs ring-4 ring-background before:content-[counter(doc-step)]"
      />
      <div className="space-y-1.5">
        <h3 className="text-base font-semibold text-foreground leading-snug">{title}</h3>
        <div className="text-sm text-foreground/90 leading-relaxed [&>p]:my-1.5 [&>ul]:my-2">
          {children}
        </div>
      </div>
    </li>
  );
}

export interface ScreenshotMarker {
  x: number;
  y: number;
  n: number;
}

interface ScreenshotProps {
  src: string;
  alt: string;
  caption?: string;
  markers?: ScreenshotMarker[];
}

export function Screenshot({ src, alt, caption, markers = [] }: ScreenshotProps) {
  return (
    <figure className="my-6 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="relative w-full overflow-hidden bg-muted/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" className="block h-auto w-full object-contain" />
        {markers.map((m) => (
          <span
            key={`${m.n}-${m.x}-${m.y}`}
            aria-label={`Anotasi nomor ${m.n}`}
            style={{ left: `${m.x}%`, top: `${m.y}%` }}
            className="pointer-events-none absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-warning text-[11px] font-bold text-warning-foreground shadow-md ring-2 ring-background"
          >
            {m.n}
          </span>
        ))}
      </div>
      {caption && (
        <figcaption className="border-t border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground leading-relaxed">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground shadow-[0_1px_0_0_var(--border)]">
      {children}
    </kbd>
  );
}

export const mdxComponents = {
  Callout,
  Steps,
  Step,
  Screenshot,
  Kbd,
  h2: (props: ComponentPropsWithoutRef<'h2'>) => (
    <h2
      className="mt-9 mb-3 scroll-mt-24 border-b border-border/70 pb-2 text-xl font-bold tracking-tight text-foreground"
      {...props}
    />
  ),
  h3: (props: ComponentPropsWithoutRef<'h3'>) => (
    <h3 className="mt-6 mb-2 scroll-mt-24 text-base font-semibold text-foreground" {...props} />
  ),
  p: (props: ComponentPropsWithoutRef<'p'>) => (
    <p className="my-3 text-sm sm:text-[15px] leading-relaxed text-foreground/90" {...props} />
  ),
  ul: (props: ComponentPropsWithoutRef<'ul'>) => (
    <ul
      className="my-3 list-disc space-y-1.5 pl-5 text-sm sm:text-[15px] text-foreground/90"
      {...props}
    />
  ),
  ol: (props: ComponentPropsWithoutRef<'ol'>) => (
    <ol
      className="my-3 list-decimal space-y-1.5 pl-5 text-sm sm:text-[15px] text-foreground/90"
      {...props}
    />
  ),
  li: (props: ComponentPropsWithoutRef<'li'>) => <li className="leading-relaxed" {...props} />,
  strong: (props: ComponentPropsWithoutRef<'strong'>) => (
    <strong className="font-semibold text-foreground" {...props} />
  ),
  blockquote: (props: ComponentPropsWithoutRef<'blockquote'>) => (
    <blockquote
      className="my-4 border-l-4 border-primary/50 bg-muted/40 py-2 pl-4 pr-3 text-sm italic text-muted-foreground rounded-r-lg"
      {...props}
    />
  ),
  hr: () => <hr className="my-8 border-border" />,
  table: (props: ComponentPropsWithoutRef<'table'>) => (
    <div className="my-5 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[480px] border-collapse text-left text-sm" {...props} />
    </div>
  ),
  thead: (props: ComponentPropsWithoutRef<'thead'>) => (
    <thead className="bg-muted text-foreground" {...props} />
  ),
  th: (props: ComponentPropsWithoutRef<'th'>) => (
    <th
      className="border-b border-border px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wide"
      {...props}
    />
  ),
  td: (props: ComponentPropsWithoutRef<'td'>) => (
    <td
      className="border-b border-border/60 px-3.5 py-2.5 align-top text-foreground/90"
      {...props}
    />
  ),
  code: (props: ComponentPropsWithoutRef<'code'>) => (
    <code
      className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12px] text-foreground"
      {...props}
    />
  ),
  a: ({ href = '', children, ...props }: ComponentPropsWithoutRef<'a'>) => {
    const isInternal = href.startsWith('/') || href.startsWith('#');
    if (isInternal) {
      return (
        <Link
          href={href}
          className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        >
          {children}
        </Link>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        {...props}
      >
        {children}
      </a>
    );
  },
};
