import { PhantomSkeleton } from '@/components/atoms/PhantomSkeleton';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { GuideCard } from '@/components/organisms/guide/GuideCard';
import type { GuideItem } from '@/types/api/guide.types';
import {
  AlertCircle,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  FileCheck,
  GraduationCap,
  HelpCircle,
  RotateCcw,
  Search,
} from 'lucide-react';

export interface InternGuideSectionProps {
  guides: GuideItem[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  searchQuery: string;
  selectedCategory: string;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onResetFilter: () => void;
  onSelectGuide?: (guide: GuideItem) => void;
  onRetry?: () => void;
}

const CATEGORIES = [
  { key: 'ALL', label: 'Semua Kategori', icon: BookOpen },
  { key: 'REGISTRATION', label: 'Pendaftaran', icon: ClipboardList },
  { key: 'ONBOARDING', label: 'Orientasi', icon: GraduationCap },
  { key: 'ATTENDANCE', label: 'Presensi', icon: CalendarCheck },
  { key: 'LOGBOOK', label: 'Jurnal', icon: FileCheck },
  { key: 'FINAL_REPORT', label: 'Laporan Akhir', icon: CheckCircle2 },
  { key: 'CERTIFICATE', label: 'Sertifikat', icon: Award },
  { key: 'GENERAL', label: 'Umum', icon: HelpCircle },
];

export function InternGuideSection({
  guides = [],
  isLoading,
  isError = false,
  errorMessage,
  searchQuery,
  selectedCategory,
  onSearchChange,
  onCategoryChange,
  onResetFilter,
  onSelectGuide,
  onRetry,
}: InternGuideSectionProps) {
  const hasFilter = Boolean(searchQuery) || selectedCategory !== 'ALL';

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Banner / Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border p-3.5 sm:p-6 md:p-8">
        <div className="flex flex-col gap-1.5 sm:gap-2 max-w-2xl">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="px-2.5 py-0.5 text-xs font-semibold">
              <BookOpen className="mr-1.5 size-3.5 text-primary" /> Pusat Panduan &amp; Video
            </Badge>
          </div>
          <h1 className="text-lg sm:text-2xl md:text-3xl font-bold tracking-tight">
            Panduan &amp; Tutorial Magang PLN Persero
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2 sm:line-clamp-none">
            Temukan panduan lengkap mulai dari orientasi onboarding, tata cara presensi berbasis
            lokasi, pengisian logbook harian, hingga penerbitan sertifikat akhir magang.
          </p>
        </div>

        {/* Search Input inside banner */}
        <div className="relative mt-3 sm:mt-4 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari topik atau kata kunci panduan..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 pointer-coarse:h-11 text-base md:text-sm bg-background/90 backdrop-blur"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = selectedCategory === cat.key;
          return (
            <Button
              key={cat.key}
              variant={isActive ? 'default' : 'outline'}
              size="sm"
              onClick={() => onCategoryChange(cat.key)}
              className="min-h-8 pointer-coarse:min-h-11 flex items-center gap-1.5 shrink-0 rounded-full text-xs"
            >
              <Icon className="size-3.5" />
              {cat.label}
            </Button>
          );
        })}
      </div>

      {/* Guides Grid */}
      {isLoading ? (
        <PhantomSkeleton loading>
          <div className="grid grid-cols-1 @2xl/main:grid-cols-2 @5xl/main:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-44 rounded-xl bg-muted" />
            ))}
          </div>
        </PhantomSkeleton>
      ) : isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-semibold">Gagal memuat daftar panduan</p>
              <p className="break-words opacity-90">
                {errorMessage || 'Terjadi kesalahan saat mengambil materi panduan.'}
              </p>
            </div>
          </div>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="min-h-9 pointer-coarse:min-h-11 bg-background text-foreground"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      ) : guides.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 sm:p-12 text-center">
          <BookOpen className="size-12 text-muted-foreground/40 mb-3" />
          <h3 className="text-base font-semibold">Tidak Ada Panduan Ditemukan</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {searchQuery
              ? `Tidak ditemukan materi panduan yang cocok dengan kata kunci "${searchQuery}".`
              : 'Belum ada materi panduan yang dipublikasikan pada kategori ini.'}
          </p>
          {hasFilter && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4 min-h-9 pointer-coarse:min-h-11"
              onClick={onResetFilter}
            >
              Reset Filter
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 @2xl/main:grid-cols-2 @5xl/main:grid-cols-3 gap-4">
          {guides.map((guide) => (
            <GuideCard
              key={guide.id}
              guide={guide}
              href={`/intern/guide/${guide.slug}`}
              onSelect={onSelectGuide}
            />
          ))}
        </div>
      )}
    </section>
  );
}
