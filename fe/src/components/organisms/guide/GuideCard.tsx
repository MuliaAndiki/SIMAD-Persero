'use client';

import { Badge } from '@/components/atoms/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import type { GuideItem } from '@/types/api/guide.types';
import { getGuideCategoryLabel } from '@/utils/guide-category';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  FileCheck,
  GraduationCap,
  PlayCircle,
} from 'lucide-react';
import Link from 'next/link';

interface GuideCardProps {
  guide: GuideItem;
  href?: string;
  onSelect?: (guide: GuideItem) => void;
}

export function GuideCard({ guide, href, onSelect }: GuideCardProps) {
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'ONBOARDING':
        return <GraduationCap className="size-4 text-emerald-600 dark:text-emerald-400" />;
      case 'ATTENDANCE':
        return <CalendarCheck className="size-4 text-blue-600 dark:text-blue-400" />;
      case 'LOGBOOK':
        return <FileCheck className="size-4 text-amber-600 dark:text-amber-400" />;
      case 'FINAL_REPORT':
        return <CheckCircle2 className="size-4 text-indigo-600 dark:text-indigo-400" />;
      default:
        return <BookOpen className="size-4 text-primary" />;
    }
  };

  const cardInner = (
    <Card className="group h-full flex flex-col justify-between gap-0 py-0 overflow-hidden transition-all duration-200 hover:border-primary/50 hover:shadow-md">
      <CardHeader className="p-4 sm:p-5 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {getCategoryIcon(guide.category)}
            <span className="truncate text-xs font-medium text-muted-foreground">
              {getGuideCategoryLabel(guide.category)}
            </span>
          </div>

          {guide.videoUrl && (
            <Badge
              variant="outline"
              className="bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20 text-xs gap-1 px-2 py-0.5 shrink-0"
            >
              <PlayCircle className="size-3" /> Video
            </Badge>
          )}
        </div>

        <CardTitle className="min-w-0 break-words text-base font-semibold group-hover:text-primary transition-colors line-clamp-2">
          {guide.title}
        </CardTitle>

        {guide.description && (
          <CardDescription className="min-w-0 break-words text-xs line-clamp-2 mt-1">
            {guide.description}
          </CardDescription>
        )}
      </CardHeader>

      <CardContent className="p-4 sm:p-5 pt-0">
        <div className="flex items-center justify-between text-xs font-medium text-primary mt-3 pt-3 border-t border-border/50">
          <span>Baca Panduan</span>
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {cardInner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect?.(guide)}
      className="block w-full h-full text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {cardInner}
    </button>
  );
}
