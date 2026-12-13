export type EvaluationAspectKey =
  | 'disciplineScore'
  | 'responsibilityScore'
  | 'teamworkScore'
  | 'communicationScore'
  | 'technicalScore'
  | 'initiativeScore';

export interface EvaluationAspectDefinition {
  key: EvaluationAspectKey;
  number: number;
  label: string;
  shortLabel: string;
  description: string;
  weightLabel: string;
  lockedByAttendance: boolean;
}

/**
 * Sumber kebenaran tunggal 6 aspek penilaian Mentor & pratinjau HR Admin (bobot merata 1/6, skala 0-100).
 * Aspek 1 (Kedisiplinan & Kehadiran) dihitung otomatis dari absensi dan terkunci di server.
 */
export const EVALUATION_ASPECTS: readonly EvaluationAspectDefinition[] = [
  {
    key: 'disciplineScore',
    number: 1,
    label: 'Kedisiplinan & Kehadiran',
    shortLabel: 'Kedisiplinan',
    description: 'Dihitung otomatis dari rekap kehadiran harian (terkunci oleh sistem).',
    weightLabel: '16,67%',
    lockedByAttendance: true,
  },
  {
    key: 'responsibilityScore',
    number: 2,
    label: 'Tanggung Jawab & Integritas',
    shortLabel: 'Tanggung Jawab',
    description: 'Ketuntasan tugas, kepatuhan prosedur, dan kejujuran dalam bekerja.',
    weightLabel: '16,67%',
    lockedByAttendance: false,
  },
  {
    key: 'teamworkScore',
    number: 3,
    label: 'Kerjasama & Hubungan Tim',
    shortLabel: 'Kerjasama',
    description: 'Kolaborasi bersama mentor, rekan magang, dan anggota bidang.',
    weightLabel: '16,67%',
    lockedByAttendance: false,
  },
  {
    key: 'communicationScore',
    number: 4,
    label: 'Komunikasi & Etika',
    shortLabel: 'Komunikasi',
    description: 'Kejelasan penyampaian informasi, sopan santun, dan sikap profesional.',
    weightLabel: '16,67%',
    lockedByAttendance: false,
  },
  {
    key: 'technicalScore',
    number: 5,
    label: 'Kemampuan Teknis / Keterampilan',
    shortLabel: 'Teknis',
    description: 'Penguasaan kompetensi bidang dan kualitas penyelesaian pekerjaan.',
    weightLabel: '16,67%',
    lockedByAttendance: false,
  },
  {
    key: 'initiativeScore',
    number: 6,
    label: 'Inisiatif & Keaktifan',
    shortLabel: 'Inisiatif',
    description: 'Keaktifan belajar, proaktif mencari solusi, dan kemandirian kerja.',
    weightLabel: '16,67%',
    lockedByAttendance: false,
  },
] as const;

export const EVALUATION_GRADE_SCALE = [
  { grade: 'A', minScore: 85, rangeLabel: '85 - 100', predicate: 'Sangat Kompeten' },
  { grade: 'B', minScore: 75, rangeLabel: '75 - 84,99', predicate: 'Kompeten' },
  { grade: 'C', minScore: 60, rangeLabel: '60 - 74,99', predicate: 'Cukup Kompeten' },
  { grade: 'D', minScore: 50, rangeLabel: '50 - 59,99', predicate: 'Kurang Kompeten' },
  { grade: 'E', minScore: 0, rangeLabel: '< 50', predicate: 'Tidak Kompeten' },
] as const;

/** Clamp input skor manual ke rentang valid 0-100 (maksimal 2 desimal). */
export function clampEvaluationScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Number(Math.min(100, Math.max(0, value)).toFixed(2));
}

/** Rata-rata skor (2 desimal), selaras 100% dengan EvaluationService.calculateScoreAndGrade di backend. */
export function calcFinalScore(scores: number[]): number {
  if (scores.length === 0) return 0;
  const sum = scores.reduce((acc, s) => acc + (Number.isFinite(Number(s)) ? Number(s) : 0), 0);
  return Number((sum / scores.length).toFixed(2));
}

/** Huruf mutu seragam dengan backend: A>=85, B>=75, C>=60, D>=50, else E. */
export function scoreToGrade(score: number): string {
  const numeric = Number(score);
  if (!Number.isFinite(numeric)) return 'E';
  for (const tier of EVALUATION_GRADE_SCALE) {
    if (numeric >= tier.minScore) return tier.grade;
  }
  return 'E';
}

/** Predikat resmi dari huruf mutu. */
export function gradeToPredicate(grade?: string | null): string {
  if (!grade) return '-';
  const normalized = grade.trim().toUpperCase();
  const matched = EVALUATION_GRADE_SCALE.find((item) => item.grade === normalized);
  return matched?.predicate ?? '-';
}

/** Kelas warna badge huruf mutu yang konsisten di Mentor & HR Admin (kontras WCAG AA). */
export function getGradeBadgeClass(grade?: string | null): string {
  switch (grade?.trim().toUpperCase()) {
    case 'A':
      return 'bg-emerald-700 text-white hover:bg-emerald-700';
    case 'B':
      return 'bg-blue-700 text-white hover:bg-blue-700';
    case 'C':
      return 'bg-amber-700 text-white hover:bg-amber-700';
    case 'D':
      return 'bg-orange-700 text-white hover:bg-orange-700';
    case 'E':
      return 'bg-rose-700 text-white hover:bg-rose-700';
    default:
      return 'bg-muted text-muted-foreground hover:bg-muted';
  }
}

/** Format skor seragam (2 desimal bila ada pecahan, tetap rapi dibaca). */
export function formatScore(score?: number | string | null): string {
  if (score === null || score === undefined || score === '') return '-';
  const numeric = Number(score);
  if (!Number.isFinite(numeric)) return '-';
  return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(2);
}
