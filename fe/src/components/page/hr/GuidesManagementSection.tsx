'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { TableLoader } from '@/components/atoms/loading';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { type RowActionItem, RowActionsMenu } from '@/components/organisms/table/RowActionsMenu';
import { StatusBadge } from '@/components/organisms/table/StatusBadge';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { GuideItem } from '@/types/api/guide.types';
import {
  AlertCircle,
  BookOpen,
  Edit2,
  Eye,
  EyeOff,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

const PAGE_SIZE = 10;

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'Semua Kategori' },
  { value: 'ONBOARDING', label: 'Orientasi' },
  { value: 'ATTENDANCE', label: 'Presensi' },
  { value: 'LOGBOOK', label: 'Jurnal' },
  { value: 'FINAL_REPORT', label: 'Laporan Akhir' },
  { value: 'CERTIFICATE', label: 'Sertifikat' },
];

export interface GuidesManagementSectionProps {
  guides: GuideItem[];
  isLoading: boolean;
  isError?: boolean;
  errorMessage?: string;
  deletingId: string | null;
  togglingId: string | null;
  onOpenCreate: () => void;
  onOpenEdit: (guide: GuideItem) => void;
  onOpenDetail: (guide: GuideItem) => void;
  onToggleStatus: (guide: GuideItem) => void;
  onDelete: (guide: GuideItem) => void;
  onRetry?: () => void;
}

function getCategoryBadge(category: string) {
  switch (category) {
    case 'ONBOARDING':
      return (
        <Badge
          variant="secondary"
          className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
        >
          Orientasi
        </Badge>
      );
    case 'ATTENDANCE':
      return (
        <Badge
          variant="secondary"
          className="bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
        >
          Presensi
        </Badge>
      );
    case 'LOGBOOK':
      return (
        <Badge
          variant="secondary"
          className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
        >
          Jurnal
        </Badge>
      );
    case 'FINAL_REPORT':
      return (
        <Badge
          variant="secondary"
          className="bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
        >
          Laporan Akhir
        </Badge>
      );
    case 'CERTIFICATE':
      return (
        <Badge
          variant="secondary"
          className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
        >
          Sertifikat
        </Badge>
      );
    default:
      return <Badge variant="outline">{category}</Badge>;
  }
}

export function GuidesManagementSection({
  guides = [],
  isLoading,
  isError = false,
  errorMessage,
  deletingId,
  togglingId,
  onOpenCreate,
  onOpenEdit,
  onOpenDetail,
  onToggleStatus,
  onDelete,
  onRetry,
}: GuidesManagementSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [page, setPage] = useState(1);

  const filteredGuides = useMemo(() => {
    let result = guides;

    if (selectedCategory !== 'ALL') {
      result = result.filter((guide) => guide.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (guide) =>
          guide.title.toLowerCase().includes(q) ||
          (guide.description?.toLowerCase().includes(q) ?? false),
      );
    }

    return result;
  }, [guides, searchQuery, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredGuides.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedGuides = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredGuides.slice(start, start + PAGE_SIZE);
  }, [filteredGuides, safePage]);

  const hasFilter = Boolean(searchQuery.trim() || selectedCategory !== 'ALL');

  const handleResetFilter = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setPage(1);
  };

  const buildActions = (guide: GuideItem): RowActionItem[] => [
    {
      key: 'preview',
      label: 'Lihat Detail Panduan',
      icon: Eye,
      onSelect: () => onOpenDetail(guide),
    },
    {
      key: 'edit',
      label: 'Edit Panduan',
      icon: Edit2,
      onSelect: () => onOpenEdit(guide),
    },
    {
      key: 'toggle-status',
      label:
        togglingId === guide.id
          ? 'Memproses...'
          : guide.isPublished
            ? 'Arsipkan (Jadikan Draf)'
            : 'Terbitkan',
      icon: guide.isPublished ? EyeOff : Eye,
      disabled: togglingId === guide.id,
      onSelect: () => onToggleStatus(guide),
    },
    {
      key: 'delete',
      label: deletingId === guide.id ? 'Menghapus...' : 'Hapus Panduan',
      icon: Trash2,
      variant: 'destructive',
      disabled: deletingId === guide.id,
      onSelect: () => onDelete(guide),
    },
  ];

  const rangeStart = filteredGuides.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredGuides.length);

  const emptyTitle = hasFilter ? 'Panduan Tidak Ditemukan' : 'Belum Ada Panduan';
  const emptyMessage = hasFilter
    ? 'Tidak ada materi panduan yang cocok dengan kata kunci atau kategori yang dipilih.'
    : 'Klik tombol Tambah Panduan untuk membuat materi baru.';
  const emptyAction = hasFilter ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleResetFilter}
      className="min-h-9 pointer-coarse:min-h-11 gap-1.5 text-xs"
    >
      <RotateCcw className="size-3.5" />
      Reset Filter
    </Button>
  ) : undefined;

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <div className="flex items-start justify-between gap-2 sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Manajemen Panduan &amp; Video Tutorial
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Kelola konten petunjuk operasional, orientasi, dan video tutorial untuk peserta magang.
          </p>
        </div>
        <Button
          onClick={onOpenCreate}
          className="shrink-0 min-h-9 pointer-coarse:min-h-11 flex items-center gap-1.5"
        >
          <Plus className="size-4" />
          <span className="sm:hidden">Tambah</span>
          <span className="hidden sm:inline">Tambah Panduan</span>
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-2.5">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul atau deskripsi panduan..."
            className="pl-9 pr-10 h-9 pointer-coarse:h-11 text-base md:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => {
                setSearchQuery('');
                setPage(1);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex size-7 pointer-coarse:size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="w-36 shrink-0 sm:w-[220px]">
          <Select
            value={selectedCategory}
            onValueChange={(val) => {
              setSelectedCategory(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full h-9 pointer-coarse:h-11">
              <SelectValue placeholder="Semua Kategori" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetFilter}
            className="h-9 shrink-0 pointer-coarse:h-11 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1.5 size-3.5" />
            Reset
          </Button>
        )}
      </div>

      {isLoading ? (
        <Card className="p-0">
          <TableLoader label="Memuat data panduan..." />
        </Card>
      ) : isError ? (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Gagal memuat data panduan</p>
              <p className="break-words opacity-90">
                {errorMessage || 'Terjadi kesalahan saat memuat daftar panduan.'}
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
      ) : (
        <ResponsiveDataView
          rows={pagedGuides}
          rowKey={(guide) => guide.id}
          tableBreakpoint="wide"
          compactHeader={{
            title: `Daftar Materi Panduan (${filteredGuides.length})`,
            description: 'Urutan tampilan materi mengikuti nomor urut display order.',
          }}
          emptyState={{
            icon: BookOpen,
            title: emptyTitle,
            message: emptyMessage,
            action: emptyAction,
          }}
          desktop={
            <DataTableCard
              title={
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="size-4 text-primary" />
                  Daftar Materi Panduan ({filteredGuides.length})
                </span>
              }
              description="Urutan tampilan materi disesuaikan dengan nomor urut display order."
              columns={[
                { label: 'Urutan', className: 'px-4 py-3 w-16 text-center font-medium' },
                { label: 'Judul Panduan' },
                { label: 'Kategori' },
                { label: 'Video', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Status', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Diperbarui' },
                { label: 'Aksi', className: 'px-4 py-3 text-right font-medium' },
              ]}
              isEmpty={pagedGuides.length === 0}
              emptyIcon={BookOpen}
              emptyTitle={emptyTitle}
              emptyMessage={emptyMessage}
              emptyAction={emptyAction}
            >
              {pagedGuides.map((guide) => (
                <tr
                  key={guide.id}
                  className="border-b last:border-0 hover:bg-muted/30 transition-colors"
                >
                  <td className="px-4 py-3.5 text-center font-semibold text-muted-foreground">
                    {guide.displayOrder ?? 0}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-foreground">{guide.title}</div>
                    {guide.description && (
                      <div className="text-xs text-muted-foreground line-clamp-1">
                        {guide.description}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">{getCategoryBadge(guide.category)}</td>
                  <td className="px-4 py-3.5 text-center">
                    {guide.videoUrl ? (
                      <Badge
                        variant="outline"
                        className="bg-red-500/10 text-red-600 border-red-500/20 text-xs gap-1"
                      >
                        <PlayCircle className="size-3" /> Ada Video
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <StatusBadge status={guide.isPublished ? 'PUBLISHED' : 'DRAFT'} />
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(guide.updatedAt).toLocaleDateString('id-ID')}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <RowActionsMenu items={buildActions(guide)} />
                  </td>
                </tr>
              ))}
            </DataTableCard>
          }
          renderCard={(guide) => (
            <DataCard
              title={guide.title}
              subtitle={
                guide.description ? (
                  <span className="line-clamp-2 break-words">{guide.description}</span>
                ) : undefined
              }
              badge={<StatusBadge status={guide.isPublished ? 'PUBLISHED' : 'DRAFT'} />}
              fields={[
                { label: 'Urutan', value: `#${guide.displayOrder ?? 0}` },
                { label: 'Kategori', value: getCategoryBadge(guide.category) },
                { label: 'Video Tutorial', value: guide.videoUrl ? 'Tersedia' : 'Tidak ada' },
                {
                  label: 'Diperbarui',
                  value: new Date(guide.updatedAt).toLocaleDateString('id-ID'),
                },
              ]}
              menuItems={buildActions(guide)}
              menuLabel="Aksi Panduan"
            />
          )}
          pagination={
            totalPages > 1 ? (
              <TablePagination
                page={safePage}
                totalPages={totalPages}
                description={
                  <span>
                    Menampilkan {rangeStart} - {rangeEnd} dari{' '}
                    <strong className="font-semibold text-foreground">
                      {filteredGuides.length}
                    </strong>{' '}
                    materi panduan
                  </span>
                }
                onPageChange={setPage}
              />
            ) : undefined
          }
        />
      )}
    </section>
  );
}
