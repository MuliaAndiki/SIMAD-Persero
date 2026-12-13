export const EvaluationStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  REVISION_REQUIRED: 'REVISION_REQUIRED',
  FINAL: 'FINAL',
} as const;

export type EvaluationStatusValue =
  (typeof EvaluationStatus)[keyof typeof EvaluationStatus];

export const EVALUATION_GRADE_SCALE = [
  { grade: 'A', minScore: 85, predicate: 'SANGAT KOMPETEN' },
  { grade: 'B', minScore: 75, predicate: 'KOMPETEN' },
  { grade: 'C', minScore: 60, predicate: 'CUKUP KOMPETEN' },
  { grade: 'D', minScore: 50, predicate: 'KURANG KOMPETEN' },
  { grade: 'E', minScore: 0, predicate: 'TIDAK KOMPETEN' },
] as const;

export interface AttendanceScoreBreakdown {
  disciplineScore: number;
  totalWorkdays: number;
  onTimeCount: number;
  lateCount: number;
  absentCount: number;
  invalidCount: number;
  pendingReviewCount: number;
  isLocked: true;
  formulaDescription: string;
}

export interface SaveEvaluationBody {
  /** Opsional & diabaikan oleh backend; selalu dihitung otomatis dari rekap absensi. */
  disciplineScore?: number;
  responsibilityScore: number;
  teamworkScore: number;
  communicationScore: number;
  technicalScore: number;
  initiativeScore: number;
  comments?: string;
}

export interface EvaluationQuery {
  page?: number;
  limit?: number;
  status?: EvaluationStatusValue;
  supervisorId?: string;
  departmentId?: string;
  officeLocationId?: string;
  keyword?: string;
}
