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
import { EvaluationFormDialog } from '@/components/organisms/evaluation/EvaluationFormDialog';
import { DataCard } from '@/components/organisms/table/DataCard';
import { DataTableCard } from '@/components/organisms/table/DataTableCard';
import { ResponsiveDataView } from '@/components/organisms/table/ResponsiveDataView';
import { TableEmptyState } from '@/components/organisms/table/TableEmptyState';
import { TablePagination } from '@/components/organisms/table/TablePagination';
import type { EvaluationItem } from '@/types/api/evaluation.types';
import { formatScore, getGradeBadgeClass, gradeToPredicate } from '@/utils/evaluation-grade';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Lock,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

export interface EvaluationsOverviewSectionProps {
  evaluations: EvaluationItem[];
  isPending: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const PAGE_SIZE = 10;

export function EvaluationsOverviewSection({
  evaluations,
  isPending,
  isError = false,
  errorMessage,
  onRetry,
}: EvaluationsOverviewSectionProps) {
  const [selectedEvaluation, setSelectedEvaluation] = useState<EvaluationItem | null>(null);
  const [keyword, setKeyword] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const avgFinalScore =
    evaluations.length > 0
      ? formatScore(
          evaluations.reduce((acc, e) => acc + (Number(e.finalScore) || 0), 0) / evaluations.length,
        )
      : '0';

  const gradeCountA = evaluations.filter((e) => e.grade === 'A').length;

  const filteredEvaluations = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return evaluations.filter((ev) => {
      if (gradeFilter !== 'ALL' && ev.grade !== gradeFilter) return false;
      if (!q) return true;
      const haystack = [
        ev.internship?.internProfile?.user?.fullName,
        ev.internship?.internProfile?.institution?.name,
        ev.internship?.department?.name,
        ev.internship?.officeLocation?.name,
        ev.supervisor?.fullName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [evaluations, gradeFilter, keyword]);

  const hasFilter = Boolean(keyword.trim() || gradeFilter !== 'ALL');
  const handleResetFilter = () => {
    setKeyword('');
    setGradeFilter('ALL');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filteredEvaluations.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedEvaluations = filteredEvaluations.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground @xl/main:text-2xl">
          <ClipboardCheck className="size-5 sm:size-6 shrink-0 text-primary" aria-hidden="true" />
          <span>Rekapitulasi Penilaian Peserta Magang</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Pantau seluruh hasil penilaian 6 aspek peserta magang dari mentor beserta skor
          kedisiplinan otomatis berbasis absensi.
        </p>
      </header>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs transition-colors hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Evaluasi</span>
              <span className="hidden sm:inline">Total Evaluasi Masuk</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <ClipboardCheck className="size-3.5" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums leading-tight">
              {evaluations.length}
            </span>
            <span className="truncate text-[10px] sm:text-xs text-muted-foreground">Peserta</span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs transition-colors hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Rata-Rata</span>
              <span className="hidden sm:inline">Rata-Rata Nilai Akhir</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Award className="size-3.5" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-300 leading-tight">
                {avgFinalScore}
              </span>
              <span className="text-[10px] sm:text-xs text-muted-foreground">/100</span>
            </div>
            <Badge
              variant="outline"
              className="hidden sm:inline-flex border-emerald-600/30 bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              Skor Rata-Rata
            </Badge>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-1 sm:gap-1.5 border-border/70 p-2.5 sm:p-3.5 shadow-2xs transition-colors hover:border-border">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-[11px] sm:text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Grade A</span>
              <span className="hidden sm:inline">Predikat Grade A</span>
            </span>
            <div className="hidden sm:flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="font-mono text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums leading-tight">
              {gradeCountA}
            </span>
            <span className="truncate text-[10px] sm:text-xs text-muted-foreground">
              {evaluations.length > 0
                ? `${Math.round((gradeCountA / evaluations.length) * 100)}%`
                : '0%'}
            </span>
          </div>
        </Card>
      </div>

      {!isPending && !isError && evaluations.length > 0 && (
        <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="Cari peserta, instansi, mentor…"
              aria-label="Cari evaluasi"
              className="h-9 pl-9 pr-10 text-base pointer-coarse:h-11 md:text-sm"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => {
                  setKeyword('');
                  setPage(1);
                }}
                aria-label="Bersihkan pencarian"
                className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-9"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Select
            value={gradeFilter}
            onValueChange={(value) => {
              setGradeFilter(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-32 shrink-0 pointer-coarse:h-11 sm:w-44">
              <SelectValue placeholder="Semua Grade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Huruf Mutu</SelectItem>
              <SelectItem value="A">Grade A</SelectItem>
              <SelectItem value="B">Grade B</SelectItem>
              <SelectItem value="C">Grade C</SelectItem>
              <SelectItem value="D">Grade D</SelectItem>
              <SelectItem value="E">Grade E</SelectItem>
            </SelectContent>
          </Select>

          {hasFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilter}
              className="min-h-9 shrink-0 pointer-coarse:min-h-11"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset
            </Button>
          )}
        </div>
      )}

      {isPending ? (
        <Card className="p-0">
          <TableLoader label="Memuat data rekap penilaian..." />
        </Card>
      ) : isError ? (
        <Card className="flex flex-wrap items-start justify-between gap-3 border-destructive/30 bg-destructive/5 p-5 text-destructive">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-sm font-semibold">Gagal memuat rekap penilaian</h2>
              <p className="break-words text-xs text-destructive/90">
                {errorMessage || 'Terjadi kendala saat mengambil data evaluasi peserta.'}
              </p>
            </div>
          </div>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 bg-background text-foreground pointer-coarse:min-h-11"
              onClick={onRetry}
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Coba Lagi
            </Button>
          )}
        </Card>
      ) : evaluations.length === 0 ? (
        <Card>
          <TableEmptyState
            icon={ClipboardCheck}
            title="Belum ada data evaluasi"
            message="Belum ada data evaluasi magang yang disubmit oleh supervisor."
          />
        </Card>
      ) : (
        <ResponsiveDataView
          rows={pagedEvaluations}
          rowKey={(ev) => ev.id ?? ev.internshipId}
          tableBreakpoint="wide"
          compactHeader={{
            title: 'Daftar Evaluasi Peserta',
            description: `${filteredEvaluations.length} dari ${evaluations.length} evaluasi`,
          }}
          emptyState={{
            icon: ClipboardCheck,
            title: 'Tidak ada evaluasi yang cocok',
            message: 'Tidak ada data penilaian yang sesuai dengan kata kunci atau filter grade.',
            action: (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilter}
                className="min-h-9 pointer-coarse:min-h-11"
              >
                Reset Filter
              </Button>
            ),
          }}
          desktop={
            <DataTableCard
              title="Daftar Evaluasi Peserta"
              description={`${filteredEvaluations.length} dari ${evaluations.length} evaluasi`}
              columns={[
                { label: 'Peserta' },
                { label: 'Departemen & Kantor' },
                { label: 'Mentor' },
                { label: 'Kedisiplinan', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Nilai Akhir', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Huruf Mutu', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Status', className: 'px-4 py-3 text-center font-medium' },
                { label: 'Rincian', className: 'px-4 py-3 text-right font-medium' },
              ]}
              isEmpty={filteredEvaluations.length === 0}
              emptyIcon={ClipboardCheck}
              emptyTitle="Tidak ada evaluasi yang cocok"
              emptyMessage="Tidak ada data penilaian yang sesuai dengan kata kunci atau filter grade."
              emptyAction={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilter}
                  className="min-h-9 pointer-coarse:min-h-11"
                >
                  Reset Filter
                </Button>
              }
            >
              {pagedEvaluations.map((ev) => (
                <tr
                  key={ev.id ?? ev.internshipId}
                  className="border-b transition-colors last:border-0 hover:bg-muted/30"
                >
                  <td className="px-4 py-3.5">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold text-foreground break-words">
                        {ev.internship?.internProfile?.user?.fullName ?? '-'}
                      </span>
                      <span className="text-xs text-muted-foreground break-words">
                        {ev.internship?.internProfile?.institution?.name ?? ''}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex min-w-0 flex-col text-xs">
                      <span className="font-medium text-foreground break-words">
                        {ev.internship?.department?.name ?? '-'}
                      </span>
                      <span className="text-muted-foreground break-words">
                        {ev.internship?.officeLocation?.name ?? '-'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-sm break-words">
                    {ev.supervisor?.fullName ?? '-'}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <div className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-xs font-semibold text-foreground tabular-nums">
                      <Lock className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span>{formatScore(ev.disciplineScore)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center font-mono text-sm font-bold tabular-nums">
                    {formatScore(ev.finalScore)}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <div className="flex flex-col items-center gap-0.5">
                      <Badge variant="default" className={getGradeBadgeClass(ev.grade)}>
                        Grade {ev.grade ?? '-'}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {gradeToPredicate(ev.grade)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <Badge
                      variant={ev.status === 'FINAL' ? 'default' : 'secondary'}
                      className="text-xs"
                    >
                      {ev.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedEvaluation(ev)}
                      aria-label={`Lihat rincian penilaian ${ev.internship?.internProfile?.user?.fullName ?? 'peserta'}`}
                      className="min-h-9 pointer-coarse:min-h-11"
                    >
                      <Eye className="mr-1.5 size-3.5" aria-hidden="true" />
                      Lihat Rincian
                    </Button>
                  </td>
                </tr>
              ))}
            </DataTableCard>
          }
          renderCard={(ev) => (
            <DataCard
              title={ev.internship?.internProfile?.user?.fullName ?? 'Peserta'}
              subtitle={ev.internship?.internProfile?.institution?.name ?? undefined}
              badge={
                <Badge variant="default" className={getGradeBadgeClass(ev.grade)}>
                  Grade {ev.grade ?? '-'}
                </Badge>
              }
              fields={[
                {
                  label: 'Departemen & Kantor',
                  value: `${ev.internship?.department?.name ?? '-'} / ${ev.internship?.officeLocation?.name ?? '-'}`,
                },
                {
                  label: 'Mentor',
                  value: ev.supervisor?.fullName ?? '-',
                },
                {
                  label: 'Nilai Akhir',
                  value: `${formatScore(ev.finalScore)} / 100 (${gradeToPredicate(ev.grade)})`,
                },
                {
                  label: 'Kedisiplinan (Absensi)',
                  value: `${formatScore(ev.disciplineScore)} · Status: ${ev.status}`,
                },
              ]}
              primaryAction={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedEvaluation(ev)}
                  className="min-h-9 w-full pointer-coarse:min-h-11"
                >
                  <Eye className="mr-1.5 size-3.5" aria-hidden="true" />
                  Lihat Rincian Nilai
                </Button>
              }
            />
          )}
          pagination={
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              description={`Menampilkan ${startIdx + 1}-${Math.min(startIdx + PAGE_SIZE, filteredEvaluations.length)} dari ${filteredEvaluations.length} evaluasi`}
              onPageChange={setPage}
            />
          }
        />
      )}

      <EvaluationFormDialog
        open={Boolean(selectedEvaluation)}
        mode="readonly"
        internship={selectedEvaluation?.internship ?? null}
        existingEvaluation={selectedEvaluation}
        attendanceSummary={selectedEvaluation?.attendanceSummary ?? null}
        onClose={() => setSelectedEvaluation(null)}
      />
    </section>
  );
}
