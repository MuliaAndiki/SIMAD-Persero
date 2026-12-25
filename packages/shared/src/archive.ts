/**
 * Kontrak bersama modul Alumni Archive & Retention (Backend & Frontend).
 */

export const ARCHIVE_INACTIVITY_DAYS = 60;

export type ArchiveTriggerType = 'CRON_60D' | 'MANUAL_HR';

export type ArchiveStatusFilter =
  | 'ALL_FINISHED'
  | 'ARCHIVED'
  | 'COMPLETED'
  | 'CERTIFICATE_GENERATED'
  | 'ELIGIBLE_CRON';

export interface ArchivedAttendanceSummary {
  totalWorkdays: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  invalidCount: number;
  pendingReviewCount: number;
  attendanceRatePercent: number;
  durationDays: number;
  capturedAt: string;
}

export interface ArchiveListQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  institutionId?: string;
  educationLevelId?: string;
  officeLocationId?: string;
  departmentId?: string;
  year?: number;
  status?: ArchiveStatusFilter;
  grade?: string;
}

export interface RunArchiveBody {
  internshipId?: string;
  limit?: number;
}

export interface AlumniResumeRow<TDate = string> {
  internshipId: string;
  userId: string | null;
  status: string;
  archivedAt: TDate | null;
  archiveTrigger: string | null;
  lastActiveAt: TDate | null;
  intern: {
    fullName: string;
    email: string;
    studentNumber: string;
  };
  institution: {
    id: string | null;
    name: string;
    shortName: string | null;
    educationLevel: string | null;
    city: string | null;
  };
  major: {
    id: string | null;
    name: string;
  };
  placement: {
    officeId: string | null;
    officeName: string;
    departmentId: string | null;
    departmentCode: string | null;
    departmentName: string;
  };
  period: {
    startDate: TDate | null;
    endDate: TDate | null;
    durationDays: number;
    durationMonths: number;
  };
  mentor: {
    supervisorId: string | null;
    supervisorName: string;
  };
  evaluation: {
    status: string | null;
    disciplineScore: number | null;
    responsibilityScore: number | null;
    teamworkScore: number | null;
    communicationScore: number | null;
    technicalScore: number | null;
    initiativeScore: number | null;
    finalScore: number | null;
    grade: string | null;
    gradePredicate: string;
    comments: string | null;
  } | null;
  attendanceSummary: ArchivedAttendanceSummary;
  certificate: {
    id: string | null;
    certificateNumber: string | null;
    verificationToken: string | null;
    generatedAt: TDate | null;
  } | null;
}

export interface InstitutionArchiveStat<TDate = string> {
  institutionId: string;
  institutionName: string;
  shortName: string | null;
  educationLevelName: string;
  city: string | null;
  province: string | null;
  alumniCount: number;
  archivedCount: number;
  majorsCount: number;
  averageScore: number | null;
  averageDurationDays: number;
  latestPeriodEnd: TDate | null;
}

export interface DepartmentArchiveStat {
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  alumniCount: number;
  archivedCount: number;
  averageScore: number | null;
}

export interface OfficeArchiveStat {
  officeLocationId: string;
  officeName: string;
  alumniCount: number;
  archivedCount: number;
}

export interface YearArchiveStat {
  year: number;
  alumniCount: number;
  archivedCount: number;
}

export interface ArchiveAnalyticsSummary<TDate = string> {
  totals: {
    totalAlumni: number;
    archivedCount: number;
    awaitingArchiveCount: number;
    eligibleForArchiveCount: number;
    uniqueInstitutionsCount: number;
    uniqueMajorsCount: number;
    averageFinalScore: number | null;
    averageDurationDays: number;
  };
  byInstitution: InstitutionArchiveStat<TDate>[];
  byDepartment: DepartmentArchiveStat[];
  byOffice: OfficeArchiveStat[];
  byYear: YearArchiveStat[];
}

export interface ArchiveCandidatePreviewItem {
  internshipId: string;
  userId: string;
  fullName: string;
  email: string;
  institutionName: string;
  lastActivityAt: string | null;
  daysInactive: number;
  evaluationStatus: string | null;
  attendanceRowsCount: number;
  attachmentFilesCount: number;
  eligibleReason: 'READY' | 'PENDING_EVALUATION';
}

export interface ArchivePreviewResult {
  inactivityThresholdDays: number;
  checkedAt: string;
  eligibleCount: number;
  readyCount: number;
  skippedPendingEvaluationCount: number;
  candidates: ArchiveCandidatePreviewItem[];
}

export interface ArchiveBatchResult {
  eligibleCount: number;
  archivedCount: number;
  skippedPendingEvaluationCount: number;
  purgedAttendanceRows: number;
  purgedFileCount: number;
  failedCount: number;
  archivedIds: string[];
}
