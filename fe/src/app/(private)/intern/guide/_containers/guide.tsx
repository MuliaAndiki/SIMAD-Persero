'use client';

import { InternGuideSection } from '@/components/page/guide/InternGuideSection';
import { useApi } from '@/hooks/useService/useApi';
import type { GuideItem } from '@/types/api/guide.types';
import { BookOpen, PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

export default function InternGuideContainer() {
  const api = useApi();
  const router = useRouter();
  const guideQuery = api.guide.query.list();
  const myInternshipQuery = api.internship.query.my();

  const hasInternship = Boolean(
    Array.isArray(myInternshipQuery.data)
      ? myInternshipQuery.data.length > 0
      : (myInternshipQuery.data as { id?: string } | null | undefined)?.id,
  );
  const docsHref = hasInternship ? '/intern/guide/docs' : '/panduan';

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const allGuides: GuideItem[] = Array.isArray(guideQuery.data)
    ? guideQuery.data
    : ((guideQuery.data as any)?.data ?? []);

  const guides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGuides
      .filter((g) => g.isPublished !== false)
      .filter((g) => {
        if (selectedCategory !== 'ALL' && g.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          g.title.toLowerCase().includes(q) ||
          (g.description?.toLowerCase().includes(q) ?? false) ||
          g.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [allGuides, selectedCategory, searchQuery]);

  const handleSelectGuide = (guide: GuideItem) => {
    router.push(`/intern/guide/${guide.slug}`);
  };

  const handleResetFilter = () => {
    setSelectedCategory('ALL');
    setSearchQuery('');
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <nav
        aria-label="Jenis panduan SIMAD"
        className="flex flex-wrap items-center gap-2 border-b border-border pb-3"
      >
        <Link
          href={docsHref}
          className="inline-flex min-h-10 sm:min-h-9 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          <BookOpen className="size-4 text-primary" aria-hidden="true" />
          <span>Panduan Penggunaan</span>
        </Link>
        <span
          aria-current="page"
          className="inline-flex min-h-10 sm:min-h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-xs"
        >
          <PlayCircle className="size-4" aria-hidden="true" />
          <span>Video &amp; Pengumuman</span>
        </span>
      </nav>

      <InternGuideSection
        guides={guides}
        isLoading={guideQuery.isPending}
        isError={guideQuery.isError}
        errorMessage={guideQuery.error instanceof Error ? guideQuery.error.message : undefined}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        onSearchChange={setSearchQuery}
        onCategoryChange={setSelectedCategory}
        onResetFilter={handleResetFilter}
        onSelectGuide={handleSelectGuide}
        onRetry={() => {
          void guideQuery.refetch();
        }}
      />
    </div>
  );
}
