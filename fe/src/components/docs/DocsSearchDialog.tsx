'use client';

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/atoms/command';
import type { DocAudience, DocSearchResult } from '@/lib/docs/schema';
import { AUDIENCE_LABEL } from '@/lib/docs/schema';
import { BookOpen, FileText, Loader2, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface DocsSearchDialogProps {
  audience: DocAudience;
  compact?: boolean;
}

export function DocsSearchDialog({ audience, compact = false }: DocsSearchDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DocSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/docs/search?q=${encodeURIComponent(query)}&audience=${encodeURIComponent(audience)}`,
          { signal: controller.signal, cache: 'no-store' },
        );
        if (!res.ok) throw new Error('Gagal memuat hasil pencarian.');
        const data = (await res.json()) as { results?: DocSearchResult[] };
        setResults(Array.isArray(data.results) ? data.results : []);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Pencarian sementara tidak tersedia. Coba lagi.');
        }
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query, audience]);

  const handleSelect = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Cari dokumentasi (Ctrl+K)"
        className={
          compact
            ? 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground cursor-pointer'
            : 'flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground cursor-pointer'
        }
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Search className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className={compact ? 'hidden sm:inline' : ''}>Cari panduan...</span>
        </span>
        {!compact && (
          <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
            Ctrl K
          </kbd>
        )}
      </button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Cari Panduan SIMAD"
        description="Ketik kata kunci untuk menemukan artikel panduan."
      >
        <CommandInput
          placeholder="Cari pendaftaran, absensi, koreksi, sertifikat..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList className="max-h-[360px]">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
              Mencari artikel...
            </div>
          )}

          {!loading && error && (
            <div className="px-4 py-6 text-center text-sm text-destructive">{error}</div>
          )}

          {!loading && !error && results.length === 0 && (
            <CommandEmpty>Tidak ada artikel yang cocok dengan kata kunci tersebut.</CommandEmpty>
          )}

          {!loading && !error && results.length > 0 && (
            <CommandGroup heading={query.trim() ? 'Hasil Pencarian' : 'Artikel Populer'}>
              {results.map((item) => (
                <CommandItem
                  key={`${item.audience}:${item.slug}`}
                  value={`${item.title} ${item.category} ${item.summary}`}
                  onSelect={() => handleSelect(item.href)}
                  className="cursor-pointer items-start gap-3 py-2.5"
                >
                  {item.audience === 'intern' ? (
                    <BookOpen className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  ) : (
                    <FileText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{item.title}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {item.category}
                      </span>
                      {item.audience !== audience && (
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          {AUDIENCE_LABEL[item.audience]}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                      {item.summary}
                    </p>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
