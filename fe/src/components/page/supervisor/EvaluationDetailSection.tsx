'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { TableLoader } from '@/components/atoms/loading';
import { Textarea } from '@/components/atoms/textarea';
import type { EvaluationItem, SaveEvaluationBody } from '@/types/api/evaluation.types';
import { cn } from '@/utils/classname';
import {
  EVALUATION_ASPECTS,
  EVALUATION_GRADE_SCALE,
  calcFinalScore,
  clampEvaluationScore,
  formatScore,
  getGradeBadgeClass,
  gradeToPredicate,
  scoreToGrade,
} from '@/utils/evaluation-grade';
import { formatDate } from '@/utils/string.format';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Lock,
  Save,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

type ManualAspectKey =
  | 'responsibilityScore'
  | 'teamworkScore'
  | 'communicationScore'
  | 'technicalScore'
  | 'initiativeScore';

const MANUAL_ASPECTS = EVALUATION_ASPECTS.filter((aspect) => !aspect.lockedByAttendance);
const DISCIPLINE_ASPECT = EVALUATION_ASPECTS.find((aspect) => aspect.lockedByAttendance)!;
const DEFAULT_MANUAL_SCORE = '80';

export interface EvaluationDetailSectionProps {
  internshipId: string;
  evaluation: EvaluationItem | null;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isSaving?: boolean;
  mode?: 'edit' | 'readonly';
  backHref?: string;
  backLabel?: string;
  onRetry: () => void;
  onSaveDraft?: (body: SaveEvaluationBody) => Promise<void>;
  onSubmitFinal?: (body: SaveEvaluationBody) => Promise<void>;
}

function parseScoreInput(raw: string): { valid: boolean; value: number; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: false, value: 0, error: 'Nilai wajib diisi (0 sampai 100).' };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { valid: false, value: 0, error: 'Masukkan angka yang valid.' };
  }
  if (parsed < 0 || parsed > 100) {
    return { valid: false, value: parsed, error: 'Rentang nilai harus antara 0 sampai 100.' };
  }
  return { valid: true, value: clampEvaluationScore(parsed) };
}

export function EvaluationDetailSection({
  internshipId,
  evaluation,
  isPending,
  isError,
  errorMessage,
  isSaving = false,
  mode = 'edit',
  backHref = '/supervisor/evaluations',
  backLabel = 'Kembali ke Daftar Penilaian',
  onRetry,
  onSaveDraft,
  onSubmitFinal,
}: EvaluationDetailSectionProps) {
  const [manualInputs, setManualInputs] = useState<Record<ManualAspectKey, string>>({
    responsibilityScore: DEFAULT_MANUAL_SCORE,
    teamworkScore: DEFAULT_MANUAL_SCORE,
    communicationScore: DEFAULT_MANUAL_SCORE,
    technicalScore: DEFAULT_MANUAL_SCORE,
    initiativeScore: DEFAULT_MANUAL_SCORE,
  });
  const [comments, setComments] = useState('');

  const hasSavedEvaluation = Boolean(evaluation?.id);
  const isFinal = evaluation?.status === 'FINAL';
  const isReadOnlyMode = mode === 'readonly';
  const isLocked = isReadOnlyMode || isFinal;
  const attendanceSummary = evaluation?.attendanceSummary ?? null;
  const internship = evaluation?.internship ?? null;

  const disciplineScore = useMemo(() => {
    if (
      isFinal &&
      evaluation?.disciplineScore !== undefined &&
      evaluation?.disciplineScore !== null
    ) {
      return Number(evaluation.disciplineScore);
    }
    if (attendanceSummary) {
      return Number(attendanceSummary.disciplineScore);
    }
    if (evaluation?.disciplineScore !== undefined && evaluation?.disciplineScore !== null) {
      return Number(evaluation.disciplineScore);
    }
    return 0;
  }, [isFinal, evaluation?.disciplineScore, attendanceSummary]);

  useEffect(() => {
    if (!internshipId || !evaluation) return;

    if (hasSavedEvaluation) {
      setManualInputs({
        responsibilityScore: String(Number(evaluation.responsibilityScore ?? 0)),
        teamworkScore: String(Number(evaluation.teamworkScore ?? 0)),
        communicationScore: String(Number(evaluation.communicationScore ?? 0)),
        technicalScore: String(Number(evaluation.technicalScore ?? 0)),
        initiativeScore: String(Number(evaluation.initiativeScore ?? 0)),
      });
      setComments(evaluation.comments ?? '');
    } else {
      setManualInputs({
        responsibilityScore: DEFAULT_MANUAL_SCORE,
        teamworkScore: DEFAULT_MANUAL_SCORE,
        communicationScore: DEFAULT_MANUAL_SCORE,
        technicalScore: DEFAULT_MANUAL_SCORE,
        initiativeScore: DEFAULT_MANUAL_SCORE,
      });
      setComments('');
    }
  }, [internshipId, hasSavedEvaluation, evaluation]);

  const parsedManual = useMemo(
    () => ({
      responsibilityScore: parseScoreInput(manualInputs.responsibilityScore),
      teamworkScore: parseScoreInput(manualInputs.teamworkScore),
      communicationScore: parseScoreInput(manualInputs.communicationScore),
      technicalScore: parseScoreInput(manualInputs.technicalScore),
      initiativeScore: parseScoreInput(manualInputs.initiativeScore),
    }),
    [manualInputs],
  );

  const hasValidationError = useMemo(
    () => Object.values(parsedManual).some((entry) => !entry.valid),
    [parsedManual],
  );

  const finalScore = useMemo(() => {
    if (isFinal && evaluation?.finalScore !== undefined && evaluation?.finalScore !== null) {
      return Number(evaluation.finalScore);
    }
    return calcFinalScore([
      disciplineScore,
      parsedManual.responsibilityScore.value,
      parsedManual.teamworkScore.value,
      parsedManual.communicationScore.value,
      parsedManual.technicalScore.value,
      parsedManual.initiativeScore.value,
    ]);
  }, [isFinal, evaluation?.finalScore, disciplineScore, parsedManual]);

  const grade = isFinal && evaluation?.grade ? evaluation.grade : scoreToGrade(finalScore);
  const predicate = gradeToPredicate(grade);

  const nonPresentCount = attendanceSummary
    ? attendanceSummary.absentCount +
      attendanceSummary.invalidCount +
      attendanceSummary.pendingReviewCount
    : 0;

  const buildPayload = (): SaveEvaluationBody => ({
    responsibilityScore: parsedManual.responsibilityScore.value,
    teamworkScore: parsedManual.teamworkScore.value,
    communicationScore: parsedManual.communicationScore.value,
    technicalScore: parsedManual.technicalScore.value,
    initiativeScore: parsedManual.initiativeScore.value,
    comments: comments.trim() || undefined,
  });

  const handleManualChange = (key: ManualAspectKey, rawValue: string) => {
    if (isLocked) return;
    setManualInputs((prev) => ({ ...prev, [key]: rawValue }));
  };

  const handleManualBlur = (key: ManualAspectKey) => {
    if (isLocked) return;
    const raw = manualInputs[key].trim();
    if (raw === '') return;
    const numeric = Number(raw);
    if (Number.isFinite(numeric)) {
      setManualInputs((prev) => ({ ...prev, [key]: String(clampEvaluationScore(numeric)) }));
    }
  };

  const handleSaveDraftClick = async () => {
    if (hasValidationError || isLocked || !onSaveDraft) return;
    await onSaveDraft(buildPayload());
  };

  const handleSubmitFinalClick = async () => {
    if (hasValidationError || isLocked || !onSubmitFinal) return;
    await onSubmitFinal(buildPayload());
  };

  const internProfile = internship?.internProfile;
  const internName = internProfile?.user?.fullName ?? 'Peserta Magang';
  const internEmail = internProfile?.user?.email ?? '';
  const studentNumber = internProfile?.studentNumber ?? '-';
  const institutionName = internProfile?.institution?.name ?? '-';
  const majorName = internProfile?.major?.name ?? '-';
  const departmentName = internship?.department?.name ?? '-';
  const officeName = internship?.officeLocation?.name ?? '-';
  const supervisorName = evaluation?.supervisor?.fullName ?? null;
  const startDate = internship?.actualStartDate ?? null;
  const endDate = internship?.actualEndDate ?? null;

  const summaryAspectRows = [
    {
      number: DISCIPLINE_ASPECT.number,
      label: DISCIPLINE_ASPECT.shortLabel,
      score: disciplineScore,
      locked: true,
    },
    ...MANUAL_ASPECTS.map((aspect) => ({
      number: aspect.number,
      label: aspect.shortLabel,
      score: parsedManual[aspect.key as ManualAspectKey].value,
      locked: false,
    })),
  ];

  return (
    <section className="flex flex-col gap-4 sm:gap-6">
      {/* Header & Navigasi Kembali */}
      <header className="flex flex-col gap-2 sm:gap-3">
        <div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="-ml-2.5 min-h-11 md:min-h-9 text-muted-foreground hover:text-foreground"
          >
            <Link href={backHref}>
              <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {backLabel}
            </Link>
          </Button>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <ClipboardCheck className="h-6 w-6 text-primary shrink-0" aria-hidden="true" />
              <span>
                {isReadOnlyMode
                  ? 'Rincian Penilaian Evaluasi Magang'
                  : isFinal
                    ? 'Hasil Penilaian Peserta Magang'
                    : 'Form Penilaian Peserta Magang'}
              </span>
            </h1>
            <p className="text-sm text-muted-foreground">
              {isReadOnlyMode
                ? 'Rincian nilai 6 aspek kompetensi (bobot merata 16,67% per aspek, skala 0 sampai 100) beserta rekap kehadiran peserta.'
                : 'Nilai 5 aspek kompetensi manual pada skala 0 sampai 100. Aspek Kedisiplinan & Kehadiran dihitung otomatis dari rekap absensi dan terkunci di server.'}
            </p>
          </div>

          {!isPending && !isError && evaluation && (
            <div className="shrink-0">
              {isFinal ? (
                <Badge variant="default" className="bg-emerald-700 text-white hover:bg-emerald-700">
                  Nilai Final (Terkunci)
                </Badge>
              ) : hasSavedEvaluation ? (
                <Badge variant="secondary">Draf Tersimpan</Badge>
              ) : (
                <Badge variant="outline">Belum Dinilai</Badge>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 3 UI States: Loading, Error, Empty/Loaded */}
      {isPending ? (
        <Card className="p-0">
          <TableLoader label="Memuat data penilaian dan rekap absensi peserta..." />
        </Card>
      ) : isError ? (
        <Card className="p-4 sm:p-6 border-destructive/30 bg-destructive/5 text-destructive flex flex-col sm:flex-row sm:items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-2">
            <div>
              <h2 className="font-semibold text-sm">Gagal memuat halaman penilaian</h2>
              <p className="text-xs text-destructive/90 mt-0.5">
                {errorMessage || 'Data peserta tidak ditemukan atau bukan peserta bimbingan Anda.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="min-h-11 sm:min-h-9"
              >
                Coba Lagi
              </Button>
              <Button asChild variant="ghost" size="sm" className="min-h-11 sm:min-h-9">
                <Link href={backHref}>Kembali ke Daftar</Link>
              </Button>
            </div>
          </div>
        </Card>
      ) : !evaluation ? (
        <Card className="items-center gap-3 p-6 text-center">
          <p className="text-sm font-medium text-foreground">Data penilaian tidak tersedia.</p>
          <Button asChild variant="outline" size="sm" className="min-h-11 sm:min-h-9">
            <Link href={backHref}>{backLabel}</Link>
          </Button>
        </Card>
      ) : (
        <>
          {/* Ringkasan Skor Live Compact untuk Mobile & Tablet (<xl) */}
          <div className="xl:hidden sticky top-14 md:top-20 z-20 flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-card/95 px-3.5 py-2 shadow-xs backdrop-blur-xs">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Skor Akhir:</span>
              <span className="font-mono text-lg font-extrabold text-primary">
                {formatScore(finalScore)}
              </span>
              <span className="text-[11px] text-muted-foreground">/ 100</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant="default" className={`text-xs font-bold ${getGradeBadgeClass(grade)}`}>
                Grade {grade}
              </Badge>
              <span className="hidden sm:inline text-xs font-medium text-muted-foreground">
                {predicate}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            {/* Kolom Kiri: Identitas, Aspek 1 (Absensi Terkunci), Aspek 2-6, Catatan */}
            <div className="min-w-0 flex flex-col gap-4 sm:gap-6">
              {/* Identitas Peserta */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" aria-hidden="true" />
                    {isReadOnlyMode ? 'Identitas Peserta Magang' : 'Identitas Peserta Bimbingan'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 sm:gap-4 text-sm @3xl/main:grid-cols-3">
                  <div className="col-span-2 min-w-0 @xl/main:col-span-1">
                    <span className="block text-xs text-muted-foreground">Nama Peserta</span>
                    <span className="font-semibold text-foreground break-words">{internName}</span>
                    {internEmail && (
                      <span className="block break-all text-xs text-muted-foreground">
                        {internEmail}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs text-muted-foreground">NIM / NIS</span>
                    <span className="font-mono font-medium text-foreground">{studentNumber}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Institusi & Jurusan
                    </span>
                    <span className="font-medium text-foreground block break-words">
                      {institutionName}
                    </span>
                    <span className="text-xs text-muted-foreground block break-words">
                      {majorName}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Bidang & Kantor
                    </span>
                    <span className="font-medium text-foreground block break-words">
                      {departmentName}
                    </span>
                    <span className="text-xs text-muted-foreground block break-words">
                      {officeName}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Periode Magang
                    </span>
                    <span className="font-medium text-foreground">
                      {startDate ? formatDate(startDate) : '-'} s/d{' '}
                      {endDate ? formatDate(endDate) : '-'}
                    </span>
                  </div>
                  {supervisorName && (
                    <div className="min-w-0">
                      <span className="block text-xs text-muted-foreground">Mentor Pembimbing</span>
                      <span className="font-medium text-foreground break-words">
                        {supervisorName}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Aspek 1: Kedisiplinan & Kehadiran (Otomatis dari Absensi, Terkunci) */}
              <Card className="border-border bg-muted/35">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Lock
                          className="h-4 w-4 text-muted-foreground shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {DISCIPLINE_ASPECT.number}. {DISCIPLINE_ASPECT.label}
                        </span>
                      </CardTitle>
                      <CardDescription>{DISCIPLINE_ASPECT.description}</CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">Otomatis dari Absensi</Badge>
                      <Badge variant="outline" className="font-mono">
                        Bobot {DISCIPLINE_ASPECT.weightLabel}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-4">
                    <div className="w-full max-w-xs space-y-1.5">
                      <Label htmlFor="eval-discipline-score" className="text-xs font-medium">
                        Skor Kedisiplinan (Terkunci)
                      </Label>
                      <Input
                        id="eval-discipline-score"
                        type="text"
                        inputMode="decimal"
                        value={`${formatScore(disciplineScore)} / 100`}
                        readOnly
                        disabled
                        aria-readonly="true"
                        aria-describedby="discipline-lock-help"
                        className="h-11 font-mono font-bold text-base bg-background text-foreground disabled:opacity-90 disabled:cursor-not-allowed"
                      />
                    </div>

                    {attendanceSummary ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1 text-xs">
                        <div className="rounded-lg border bg-background px-3 py-2">
                          <span className="block text-[11px] text-muted-foreground">
                            Tepat Waktu (100%)
                          </span>
                          <span className="font-mono font-semibold text-sm text-foreground">
                            {attendanceSummary.onTimeCount} hari
                          </span>
                        </div>
                        <div className="rounded-lg border bg-background px-3 py-2">
                          <span className="block text-[11px] text-muted-foreground">
                            Terlambat (75%)
                          </span>
                          <span className="font-mono font-semibold text-sm text-foreground">
                            {attendanceSummary.lateCount} hari
                          </span>
                        </div>
                        <div className="rounded-lg border bg-background px-3 py-2">
                          <span className="block text-[11px] text-muted-foreground">
                            Alpha / Invalid (0%)
                          </span>
                          <span className="font-mono font-semibold text-sm text-foreground">
                            {nonPresentCount} hari
                          </span>
                        </div>
                        <div className="rounded-lg border bg-background px-3 py-2">
                          <span className="block text-[11px] text-muted-foreground">
                            Total Hari Kerja
                          </span>
                          <span className="font-mono font-semibold text-sm text-foreground">
                            {attendanceSummary.totalWorkdays} hari
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Rincian rekap absensi harian belum tersedia untuk peserta ini.
                      </p>
                    )}
                  </div>

                  <p id="discipline-lock-help" className="text-xs text-muted-foreground">
                    {attendanceSummary && attendanceSummary.totalWorkdays === 0
                      ? 'Belum terdapat catatan absensi hari kerja pada periode ini sehingga skor otomatis tercatat 0.'
                      : 'Skor ini dihitung dan dikunci langsung oleh server dari absensi hari kerja (akhir pekan dan hari libur nasional dikecualikan). Mentor tidak dapat mengubah nilai ini.'}
                  </p>
                </CardContent>
              </Card>

              {/* Aspek 2-6: Penilaian Manual Mentor */}
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">
                        Penilaian Kompetensi Mentor (Aspek 2 sampai 6)
                      </CardTitle>
                      <CardDescription>
                        Isi angka 0 sampai 100 pada setiap aspek. Bobot masing-masing aspek 16,67%.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 sm:gap-4 @2xl/main:grid-cols-2">
                  {MANUAL_ASPECTS.map((aspect) => {
                    const key = aspect.key as ManualAspectKey;
                    const fieldState = parsedManual[key];
                    const inputId = `detail-eval-${key}`;
                    const descId = `detail-eval-${key}-desc`;

                    return (
                      <div
                        key={key}
                        className="flex flex-col justify-between gap-2.5 rounded-lg border p-3 sm:p-4 bg-card"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <Label
                              htmlFor={inputId}
                              className="text-sm font-semibold leading-snug text-foreground"
                            >
                              {aspect.number}. {aspect.label}
                            </Label>
                            <span className="text-xs font-mono text-muted-foreground shrink-0">
                              {aspect.weightLabel}
                            </span>
                          </div>
                          <p id={descId} className="text-xs text-muted-foreground leading-relaxed">
                            {aspect.description}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <Input
                            id={inputId}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            step="0.5"
                            value={manualInputs[key]}
                            onChange={(e) => handleManualChange(key, e.target.value)}
                            onBlur={() => handleManualBlur(key)}
                            disabled={isSaving}
                            readOnly={isLocked}
                            aria-readonly={isLocked}
                            aria-invalid={!fieldState.valid}
                            aria-describedby={descId}
                            className={cn(
                              'h-11 font-mono font-semibold text-base',
                              isLocked && 'cursor-default bg-muted/35 text-foreground',
                            )}
                          />
                          {!fieldState.valid && !isLocked && (
                            <p className="text-xs text-destructive" role="alert">
                              {fieldState.error}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              {/* Catatan Mentor */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Catatan & Masukan Mentor</CardTitle>
                  <CardDescription>
                    Tuliskan apresiasi, catatan perkembangan, atau saran perbaikan untuk peserta.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Label htmlFor="detail-evaluation-comments" className="sr-only">
                    Catatan dan masukan mentor untuk peserta
                  </Label>
                  <Textarea
                    id="detail-evaluation-comments"
                    rows={4}
                    placeholder={
                      isLocked
                        ? 'Tidak ada catatan tambahan dari mentor.'
                        : 'Contoh: Peserta cepat memahami alur kerja lapangan dan aktif berkoordinasi dengan tim...'
                    }
                    value={comments}
                    onChange={(e) => {
                      if (!isLocked) setComments(e.target.value);
                    }}
                    disabled={isSaving}
                    readOnly={isLocked}
                    aria-readonly={isLocked}
                    className={cn(
                      isLocked && 'cursor-default bg-muted/35 text-foreground resize-none',
                    )}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Kolom Kanan (Sticky di Desktop): Ringkasan Nilai, Aksi & Skala */}
            <aside className="flex flex-col gap-4 xl:sticky xl:top-6">
              <Card className="border-primary/30">
                <CardHeader>
                  <CardTitle className="text-base">Ringkasan Nilai Akhir</CardTitle>
                  <CardDescription>
                    Kalkulasi rata-rata 6 aspek (pembulatan 2 desimal)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl bg-primary/5 border border-primary/20 p-4 flex items-center justify-between gap-3">
                    <div>
                      <span className="block text-xs text-muted-foreground">Skor Akhir</span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-3xl font-extrabold font-mono text-primary">
                          {formatScore(finalScore)}
                        </span>
                        <span className="text-xs text-muted-foreground">/ 100</span>
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <Badge
                        variant="default"
                        className={`text-sm px-3 py-1 font-bold ${getGradeBadgeClass(grade)}`}
                      >
                        Grade {grade}
                      </Badge>
                      <span className="block text-xs font-semibold text-foreground">
                        {predicate}
                      </span>
                    </div>
                  </div>

                  {/* Daftar 6 Aspek */}
                  <dl className="divide-y divide-border text-xs">
                    {summaryAspectRows.map((row) => (
                      <div
                        key={row.number}
                        className="py-2 flex items-center justify-between gap-2"
                      >
                        <dt className="text-muted-foreground flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-foreground">{row.number}.</span>
                          <span className="truncate">{row.label}</span>
                          {row.locked && (
                            <Lock
                              className="h-3 w-3 text-muted-foreground shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </dt>
                        <dd className="font-mono font-semibold text-foreground shrink-0">
                          {formatScore(row.score)}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {/* Tombol Aksi / Info Status */}
                  {isFinal ? (
                    <div className="rounded-lg border border-emerald-600/30 bg-emerald-600/10 p-3 text-xs text-foreground space-y-1">
                      <p className="font-semibold flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Penilaian Sudah Difinalisasi
                      </p>
                      <p className="text-muted-foreground">
                        {evaluation.submittedAt
                          ? `Difinalisasi pada ${formatDate(evaluation.submittedAt)}. Nilai terkunci permanen.`
                          : 'Nilai sudah terkunci permanen dan diteruskan ke antrean sertifikat HR Admin.'}
                      </p>
                    </div>
                  ) : isReadOnlyMode ? (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-foreground space-y-1">
                      <p className="font-semibold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Masih Berstatus Draf
                      </p>
                      <p className="text-muted-foreground">
                        Nilai aspek kompetensi masih dapat diperbarui oleh Mentor pembimbing hingga
                        difinalisasi.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5 pt-1">
                      <Button
                        type="button"
                        onClick={handleSubmitFinalClick}
                        disabled={isSaving || hasValidationError}
                        className="w-full min-h-11 bg-emerald-700 hover:bg-emerald-800 text-white"
                      >
                        <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {isSaving ? 'Memproses...' : 'Finalisasi Nilai'}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleSaveDraftClick}
                        disabled={isSaving || hasValidationError}
                        className="w-full min-h-11"
                      >
                        <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        {isSaving ? 'Menyimpan...' : 'Simpan Draf'}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Acuan Skala Nilai */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Acuan Skala Huruf Mutu</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs">
                  {EVALUATION_GRADE_SCALE.map((tier) => (
                    <div
                      key={tier.grade}
                      className="flex items-center justify-between gap-2 py-1 border-b border-border/50 last:border-0"
                    >
                      <span className="font-semibold text-foreground">
                        Grade {tier.grade} ({tier.rangeLabel})
                      </span>
                      <span className="text-muted-foreground">{tier.predicate}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
