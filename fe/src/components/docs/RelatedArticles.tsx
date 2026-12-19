import type { DocSummary } from '@/lib/docs/schema';
import { BookOpen } from 'lucide-react';
import Link from 'next/link';

interface RelatedArticlesProps {
  items: DocSummary[];
}

export function RelatedArticles({ items }: RelatedArticlesProps) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="related-articles-heading" className="mt-8">
      <h2
        id="related-articles-heading"
        className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-foreground"
      >
        <BookOpen className="size-4 text-primary" aria-hidden="true" />
        Artikel Terkait
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <Link
            key={item.slug}
            href={item.href}
            className="group flex flex-col gap-1 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-muted/40"
          >
            <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              {item.category}
            </span>
            <span className="text-sm font-semibold text-foreground group-hover:text-primary">
              {item.title}
            </span>
            <span className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
              {item.summary}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
