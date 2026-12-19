import type { DocSummary } from '@/lib/docs/schema';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface ArticleNavProps {
  prev: DocSummary | null;
  next: DocSummary | null;
}

export function ArticleNav({ prev, next }: ArticleNavProps) {
  if (!prev && !next) return null;

  return (
    <nav
      aria-label="Navigasi antarartikel"
      className="mt-10 grid grid-cols-1 gap-3 border-t border-border pt-6 sm:grid-cols-2"
    >
      {prev ? (
        <Link
          href={prev.href}
          className="group flex min-h-16 flex-col justify-center rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-primary/50 hover:bg-muted/40"
        >
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
            Sebelumnya
          </span>
          <span className="mt-1 text-sm font-semibold text-foreground group-hover:text-primary">
            {prev.title}
          </span>
        </Link>
      ) : (
        <div className="hidden sm:block" />
      )}

      {next && (
        <Link
          href={next.href}
          className="group flex min-h-16 flex-col items-end justify-center rounded-xl border border-border bg-card px-4 py-3 text-right transition-colors hover:border-primary/50 hover:bg-muted/40"
        >
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
            Berikutnya
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="mt-1 text-sm font-semibold text-foreground group-hover:text-primary">
            {next.title}
          </span>
        </Link>
      )}
    </nav>
  );
}
