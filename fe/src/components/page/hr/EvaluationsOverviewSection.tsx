'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { TableLoader } from '@/components/atoms/loading';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/atoms/table';
import { EvaluationFormDialog } from '@/components/organisms/evaluation/EvaluationFormDialog';
import type { EvaluationItem } from '@/types/api/evaluation.types';
import { formatScore, getGradeBadgeClass, gradeToPredicate } from '@/utils/evaluation-grade';
import { AlertCircle, Award, CheckCircle2, ClipboardCheck, Eye, Lock } from 'lucide-react';
import { useState } from 'react';

export interface EvaluationsOverviewSectionProps {
  evaluations: EvaluationItem[];
  isPending: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function EvaluationsOverviewSection({
  evaluations,
  isPending,
  isError = false,
  errorMessage,
  onRetry,
}: EvaluationsOverviewSectionProps) {
  const [selectedEvaluation, setSelectedEvaluation] = useState<EvaluationItem | null>(null);

  const avgFinalScore =
    evaluations.length > 0
      ? formatScore(
          evaluations.reduce((acc, e) => acc + (Number(e.finalScore) || 0), 0) / evaluations.length,
        )
      : '0';

  const gradeCountA = evaluations.filter((e) => e.grade === 'A').length;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-primary" aria-hidden="true" />
          Rekapitulasi Penilaian Peserta Magang
        </h1>
        <p className="text-sm text-muted-foreground">
          Pantau seluruh hasil penilaian 6 aspek peserta magang dari mentor beserta skor
          kedisiplinan otomatis berbasis absensi.
        </p>
      </header>

      {/* High-Density Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="flex flex-col justify-between p-3.5 border-border/70 hover:border-border shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Evaluasi Masuk</span>
            <div className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <ClipboardCheck className="size-3.5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground">
              {evaluations.length}
            </span>
            <span className="text-xs text-muted-foreground">Peserta Terdata</span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-3.5 border-border/70 hover:border-border shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Rata-Rata Nilai Akhir</span>
            <div className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <Award className="size-3.5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold font-mono tracking-tight text-emerald-700 dark:text-emerald-400">
                {avgFinalScore}
              </span>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
            <Badge
              variant="outline"
              className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] px-1.5 py-0"
            >
              Skor Rata-Rata
            </Badge>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-3.5 border-border/70 hover:border-border shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Predikat Grade A</span>
            <div className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-400">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground">
              {gradeCountA}
            </span>
            <span className="text-xs text-muted-foreground">
              {evaluations.length > 0
                ? `${Math.round((gradeCountA / evaluations.length) * 100)}% dari total`
                : '0%'}
            </span>
          </div>
        </Card>
      </div>

      {isPending ? (
        <Card>
          <TableLoader label="Memuat data rekap penilaian..." />
        </Card>
      ) : isError ? (
        <Card className="p-6 border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1.5">
            <h2 className="font-semibold text-sm">Gagal memuat rekap penilaian</h2>
            <p className="text-xs text-destructive/90">
              {errorMessage || 'Terjadi kendala saat mengambil data evaluasi peserta.'}
            </p>
            {onRetry && (
              <Button variant="outline" size="sm" className="mt-1 w-fit" onClick={onRetry}>
                Coba Lagi
              </Button>
            )}
          </div>
        </Card>
      ) : evaluations.length === 0 ? (
        <Card className="p-12 text-center text-muted-foreground">
          Belum ada data evaluasi magang yang disubmit oleh supervisor.
        </Card>
      ) : (
        <div className="rounded-lg border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="font-semibold">Nama Peserta</TableHead>
                <TableHead className="font-semibold">Departemen & Kantor</TableHead>
                <TableHead className="font-semibold">Mentor</TableHead>
                <TableHead className="font-semibold text-center">Kedisiplinan (Absensi)</TableHead>
                <TableHead className="font-semibold text-center">Nilai Akhir</TableHead>
                <TableHead className="font-semibold text-center">Huruf Mutu</TableHead>
                <TableHead className="font-semibold text-center">Status</TableHead>
                <TableHead className="font-semibold text-right">Rincian</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {evaluations.map((ev) => (
                <TableRow key={ev.id ?? ev.internshipId}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-semibold text-foreground">
                        {ev.internship?.internProfile?.user?.fullName ?? '-'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {ev.internship?.internProfile?.institution?.name ?? ''}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col text-xs">
                      <span className="font-medium text-foreground">
                        {ev.internship?.department?.name ?? '-'}
                      </span>
                      <span className="text-muted-foreground">
                        {ev.internship?.officeLocation?.name ?? '-'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{ev.supervisor?.fullName ?? '-'}</TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5 text-xs font-mono font-semibold text-foreground">
                      <Lock className="h-3 w-3 text-muted-foreground shrink-0" aria-hidden="true" />
                      <span>{formatScore(ev.disciplineScore)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center font-mono font-bold text-sm">
                    {formatScore(ev.finalScore)}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center gap-0.5">
                      <Badge variant="default" className={getGradeBadgeClass(ev.grade)}>
                        Grade {ev.grade ?? '-'}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {gradeToPredicate(ev.grade)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={ev.status === 'FINAL' ? 'default' : 'secondary'}
                      className="text-xs"
                    >
                      {ev.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedEvaluation(ev)}
                      aria-label={`Lihat rincian penilaian ${ev.internship?.internProfile?.user?.fullName ?? 'peserta'}`}
                    >
                      <Eye className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Lihat Rincian
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pratinjau Rincian 6 Aspek Read-Only (identik dengan form Mentor) */}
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
