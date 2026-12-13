'use client';

import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/dialog';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { Textarea } from '@/components/atoms/textarea';
import type {
  AttendanceScoreBreakdown,
  EvaluationItem,
  SaveEvaluationBody,
} from '@/types/api/evaluation.types';
import type { InternshipResponse } from '@/types/api/internship.types';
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
import { CheckCircle2, ClipboardCheck, Loader2, Lock, User } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

type ManualAspectKey =
  | 'responsibilityScore'
  | 'teamworkScore'
  | 'communicationScore'
  | 'technicalScore'
  | 'initiativeScore';

const MANUAL_ASPECTS = EVALUATION_ASPECTS.filter((aspect) => !aspect.lockedByAttendance);
const DISCIPLINE_ASPECT = EVALUATION_ASPECTS.find((aspect) => aspect.lockedByAttendance)!;

const DEFAULT_MANUAL_SCORE = '80';

export interface EvaluationFormDialogProps {
  open: boolean;
  internship: InternshipResponse | any | null;
  existingEvaluation: EvaluationItem | null;
  attendanceSummary?: AttendanceScoreBreakdown | null;
  isLoadingDetail?: boolean;
  mode?: 'edit' | 'readonly';
  isSaving?: boolean;
  onClose: () => void;
  onSaveDraft?: (internshipId: string, body: SaveEvaluationBody) => Promise<void>;
  onSubmitFinal?: (internshipId: string, body: SaveEvaluationBody) => Promise<void>;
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

export function EvaluationFormDialog({
  open,
  internship,
  existingEvaluation,
  attendanceSummary,
  isLoadingDetail = false,
  mode = 'edit',
  isSaving = false,
  onClose,
  onSaveDraft,
  onSubmitFinal,
}: EvaluationFormDialogProps) {
  const [manualInputs, setManualInputs] = useState<Record<ManualAspectKey, string>>({
    responsibilityScore: DEFAULT_MANUAL_SCORE,
    teamworkScore: DEFAULT_MANUAL_SCORE,
    communicationScore: DEFAULT_MANUAL_SCORE,
    technicalScore: DEFAULT_MANUAL_SCORE,
    initiativeScore: DEFAULT_MANUAL_SCORE,
  });
  const [comments, setComments] = useState('');

  const hasSavedEvaluation = Boolean(existingEvaluation?.id);
  const isFinal = existingEvaluation?.status === 'FINAL';
  const isReadOnly = mode === 'readonly' || isFinal;

  const resolvedAttendanceSummary: AttendanceScoreBreakdown | null =
    attendanceSummary ??
    existingEvaluation?.attendanceSummary ??
    internship?.attendanceSummary ??
    null;

  const disciplineScore = useMemo(() => {
    if (
      isFinal &&
      existingEvaluation?.disciplineScore !== undefined &&
      existingEvaluation?.disciplineScore !== null
    ) {
      return Number(existingEvaluation.disciplineScore);
    }
    if (resolvedAttendanceSummary) {
      return Number(resolvedAttendanceSummary.disciplineScore);
    }
    if (
      existingEvaluation?.disciplineScore !== undefined &&
      existingEvaluation?.disciplineScore !== null
    ) {
      return Number(existingEvaluation.disciplineScore);
    }
    return 0;
  }, [isFinal, existingEvaluation?.disciplineScore, resolvedAttendanceSummary]);

  const activeInternshipId = internship?.id ?? null;

  useEffect(() => {
    if (!open || !activeInternshipId) return;

    if (hasSavedEvaluation && existingEvaluation) {
      setManualInputs({
        responsibilityScore: String(Number(existingEvaluation.responsibilityScore ?? 0)),
        teamworkScore: String(Number(existingEvaluation.teamworkScore ?? 0)),
        communicationScore: String(Number(existingEvaluation.communicationScore ?? 0)),
        technicalScore: String(Number(existingEvaluation.technicalScore ?? 0)),
        initiativeScore: String(Number(existingEvaluation.initiativeScore ?? 0)),
      });
      setComments(existingEvaluation.comments ?? '');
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
  }, [open, activeInternshipId, hasSavedEvaluation, existingEvaluation]);

  const parsedManual = useMemo(() => {
    const entries: Record<ManualAspectKey, { valid: boolean; value: number; error?: string }> = {
      responsibilityScore: parseScoreInput(manualInputs.responsibilityScore),
      teamworkScore: parseScoreInput(manualInputs.teamworkScore),
      communicationScore: parseScoreInput(manualInputs.communicationScore),
      technicalScore: parseScoreInput(manualInputs.technicalScore),
      initiativeScore: parseScoreInput(manualInputs.initiativeScore),
    };
    return entries;
  }, [manualInputs]);

  const hasValidationError = useMemo(
    () => Object.values(parsedManual).some((entry) => !entry.valid),
    [parsedManual],
  );

  const finalScore = useMemo(() => {
    if (
      isFinal &&
      existingEvaluation?.finalScore !== undefined &&
      existingEvaluation?.finalScore !== null
    ) {
      return Number(existingEvaluation.finalScore);
    }
    return calcFinalScore([
      disciplineScore,
      parsedManual.responsibilityScore.value,
      parsedManual.teamworkScore.value,
      parsedManual.communicationScore.value,
      parsedManual.technicalScore.value,
      parsedManual.initiativeScore.value,
    ]);
  }, [isFinal, existingEvaluation?.finalScore, disciplineScore, parsedManual]);

  const grade =
    isFinal && existingEvaluation?.grade ? existingEvaluation.grade : scoreToGrade(finalScore);
  const predicate = gradeToPredicate(grade);

  const buildPayload = (): SaveEvaluationBody => ({
    responsibilityScore: parsedManual.responsibilityScore.value,
    teamworkScore: parsedManual.teamworkScore.value,
    communicationScore: parsedManual.communicationScore.value,
    technicalScore: parsedManual.technicalScore.value,
    initiativeScore: parsedManual.initiativeScore.value,
    comments: comments.trim() || undefined,
  });

  const handleManualChange = (key: ManualAspectKey, rawValue: string) => {
    setManualInputs((prev) => ({ ...prev, [key]: rawValue }));
  };

  const handleManualBlur = (key: ManualAspectKey) => {
    const raw = manualInputs[key].trim();
    if (raw === '') return;
    const numeric = Number(raw);
    if (Number.isFinite(numeric)) {
      setManualInputs((prev) => ({ ...prev, [key]: String(clampEvaluationScore(numeric)) }));
    }
  };

  const handleSaveDraft = async () => {
    if (!internship || !onSaveDraft || hasValidationError) return;
    await onSaveDraft(internship.id, buildPayload());
    onClose();
  };

  const handleSubmitFinal = async () => {
    if (!internship || !onSubmitFinal || hasValidationError) return;
    await onSubmitFinal(internship.id, buildPayload());
    onClose();
  };

  const internName =
    internship?.internProfile?.user?.fullName ?? internship?.user?.fullName ?? 'Peserta Magang';
  const studentNumber = internship?.internProfile?.studentNumber;
  const departmentName = internship?.department?.name ?? '-';
  const officeName = internship?.officeLocation?.name ?? '-';
  const supervisorName = existingEvaluation?.supervisor?.fullName;

  const nonPresentCount = resolvedAttendanceSummary
    ? resolvedAttendanceSummary.absentCount +
      resolvedAttendanceSummary.invalidCount +
      resolvedAttendanceSummary.pendingReviewCount
    : 0;

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            {mode === 'readonly'
              ? 'Rincian Penilaian Evaluasi Magang'
              : 'Penilaian Evaluasi Magang Peserta'}
          </DialogTitle>
          <DialogDescription>
            Struktur penilaian 6 aspek kompetensi dengan bobot merata (16,67% per aspek, skala 0
            sampai 100). Aspek Kedisiplinan & Kehadiran dihitung otomatis dari rekap absensi dan
            dikunci oleh sistem.
          </DialogDescription>
        </DialogHeader>

        {/* Info Peserta */}
        <div className="rounded-lg border bg-muted/30 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <User className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h4 className="font-semibold text-sm text-foreground truncate">{internName}</h4>
              <p className="text-xs text-muted-foreground truncate">
                {studentNumber ? `NIM ${studentNumber} · ` : ''}
                {departmentName} · {officeName}
              </p>
              {mode === 'readonly' && supervisorName && (
                <p className="text-xs text-muted-foreground truncate">Mentor: {supervisorName}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {isLoadingDetail && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Menyinkronkan absensi...
              </span>
            )}
            {isFinal ? (
              <Badge variant="default" className="bg-emerald-700 text-white hover:bg-emerald-700">
                Nilai Final
              </Badge>
            ) : hasSavedEvaluation ? (
              <Badge variant="secondary">Draf</Badge>
            ) : (
              <Badge variant="outline">Belum Dinilai</Badge>
            )}
          </div>
        </div>

        {/* Aspek 1: Kedisiplinan & Kehadiran (Terkunci Otomatis dari Absensi) */}
        <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5">
              <Label
                htmlFor="disciplineScore"
                className="text-sm font-semibold text-foreground flex items-center gap-1.5"
              >
                <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                <span>
                  {DISCIPLINE_ASPECT.number}. {DISCIPLINE_ASPECT.label}
                </span>
              </Label>
              <p className="text-xs text-muted-foreground">{DISCIPLINE_ASPECT.description}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Badge variant="secondary" className="text-[11px] font-medium">
                Otomatis dari Absensi
              </Badge>
              <Badge variant="outline" className="text-[11px] font-mono">
                Bobot {DISCIPLINE_ASPECT.weightLabel}
              </Badge>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="sm:w-40 shrink-0">
              <Input
                id="disciplineScore"
                type="text"
                inputMode="decimal"
                value={formatScore(disciplineScore)}
                readOnly
                disabled
                aria-readonly="true"
                aria-describedby="discipline-formula-note"
                className="font-mono font-bold text-base bg-background/70 text-foreground disabled:opacity-90 disabled:cursor-not-allowed"
              />
            </div>

            {resolvedAttendanceSummary ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 text-xs">
                <div className="rounded-md border bg-background px-2.5 py-1.5">
                  <span className="block text-[11px] text-muted-foreground">
                    Tepat Waktu (100%)
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {resolvedAttendanceSummary.onTimeCount} hari
                  </span>
                </div>
                <div className="rounded-md border bg-background px-2.5 py-1.5">
                  <span className="block text-[11px] text-muted-foreground">Terlambat (75%)</span>
                  <span className="font-mono font-semibold text-foreground">
                    {resolvedAttendanceSummary.lateCount} hari
                  </span>
                </div>
                <div className="rounded-md border bg-background px-2.5 py-1.5">
                  <span className="block text-[11px] text-muted-foreground">
                    Alpha / Invalid (0%)
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {nonPresentCount} hari
                  </span>
                </div>
                <div className="rounded-md border bg-background px-2.5 py-1.5">
                  <span className="block text-[11px] text-muted-foreground">Total Hari Kerja</span>
                  <span className="font-mono font-semibold text-foreground">
                    {resolvedAttendanceSummary.totalWorkdays} hari
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Data rekap absensi belum tersedia untuk rincian harian.
              </p>
            )}
          </div>

          <p id="discipline-formula-note" className="text-[11px] text-muted-foreground">
            {resolvedAttendanceSummary && resolvedAttendanceSummary.totalWorkdays === 0
              ? 'Belum terdapat catatan absensi hari kerja pada periode ini sehingga nilai otomatis tercatat 0.'
              : 'Nilai ini dikunci secara otomatis oleh server (tidak dapat diubah manual). Akhir pekan dan hari libur nasional dikecualikan dari perhitungan.'}
          </p>
        </div>

        {/* Aspek 2-6: Penilaian Manual Mentor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Penilaian Kompetensi Mentor (Aspek 2 sampai 6)
            </span>
            <span className="text-[11px] text-muted-foreground">Skala 0 sampai 100</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {MANUAL_ASPECTS.map((aspect) => {
              const key = aspect.key as ManualAspectKey;
              const fieldState = parsedManual[key];
              const inputId = `eval-${key}`;
              const descId = `eval-${key}-desc`;

              return (
                <div key={key} className="grid gap-1.5 rounded-lg border p-3 bg-card">
                  <div className="flex items-start justify-between gap-2">
                    <Label htmlFor={inputId} className="text-xs font-semibold leading-snug">
                      {aspect.number}. {aspect.label}
                    </Label>
                    <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                      {aspect.weightLabel}
                    </span>
                  </div>
                  <Input
                    id={inputId}
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={manualInputs[key]}
                    onChange={(e) => handleManualChange(key, e.target.value)}
                    onBlur={() => handleManualBlur(key)}
                    disabled={isReadOnly || isSaving}
                    readOnly={isReadOnly}
                    aria-invalid={!fieldState.valid}
                    aria-describedby={descId}
                    className="font-mono font-semibold"
                  />
                  {!fieldState.valid && !isReadOnly ? (
                    <p id={descId} className="text-[11px] text-destructive" role="alert">
                      {fieldState.error}
                    </p>
                  ) : (
                    <p id={descId} className="text-[11px] text-muted-foreground leading-relaxed">
                      {aspect.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Skor Akhir, Grade, Predikat & Referensi Skala */}
        <div className="p-3.5 rounded-xl border bg-primary/5 border-primary/20 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-muted-foreground">
                Rata-Rata Nilai Akhir (6 Aspek)
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-2xl font-extrabold font-mono text-primary">
                  {formatScore(finalScore)}
                </span>
                <span className="text-xs text-muted-foreground">/ 100</span>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <span className="text-xs font-medium text-muted-foreground">
                Huruf Mutu & Predikat
              </span>
              <div className="mt-1 flex flex-wrap items-center sm:justify-end gap-2">
                <Badge
                  variant="default"
                  className={`text-sm px-3 py-0.5 font-bold ${getGradeBadgeClass(grade)}`}
                >
                  Grade {grade}
                </Badge>
                <span className="text-xs font-semibold text-foreground">{predicate}</span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-primary/15 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {EVALUATION_GRADE_SCALE.map((tier) => (
              <span key={tier.grade}>
                <strong className="text-foreground">{tier.grade}</strong> ({tier.rangeLabel}:{' '}
                {tier.predicate})
              </span>
            ))}
          </div>
        </div>

        {/* Catatan Supervisor */}
        <div className="grid gap-1.5">
          <Label htmlFor="evaluation-comments" className="text-xs font-medium">
            Catatan / Masukan Mentor untuk Peserta
          </Label>
          <Textarea
            id="evaluation-comments"
            rows={2}
            placeholder={
              isReadOnly
                ? 'Tidak ada catatan tambahan dari mentor.'
                : 'Tuliskan apresiasi, saran pengembangan kompetensi, atau evaluasi kualitatif...'
            }
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            disabled={isReadOnly || isSaving}
            readOnly={isReadOnly}
          />
        </div>

        <DialogFooter className="gap-2 sm:gap-2 mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
            className="min-h-11 sm:min-h-9"
          >
            Tutup
          </Button>
          {!isReadOnly && (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={handleSaveDraft}
                disabled={isSaving || isLoadingDetail || hasValidationError}
                className="min-h-11 sm:min-h-9"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan Draf'}
              </Button>
              <Button
                type="button"
                onClick={handleSubmitFinal}
                disabled={isSaving || isLoadingDetail || hasValidationError}
                className="min-h-11 sm:min-h-9 bg-emerald-700 hover:bg-emerald-800 text-white"
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {isSaving ? 'Memproses...' : 'Finalisasi Nilai'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
