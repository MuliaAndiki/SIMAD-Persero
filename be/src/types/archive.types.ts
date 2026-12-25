/**
 * Types modul Archive (Backend).
 * Kontrak bersama di-re-export dari `@simad/shared/archive` dengan spesialisasi `Date` Prisma.
 */
import type {
  AlumniResumeRow as SharedAlumniResumeRow,
  ArchiveAnalyticsSummary as SharedArchiveAnalyticsSummary,
  InstitutionArchiveStat as SharedInstitutionArchiveStat,
} from '@simad/shared/archive';

export {
  ARCHIVE_INACTIVITY_DAYS,
  type ArchiveBatchResult,
  type ArchiveCandidatePreviewItem,
  type ArchiveListQuery,
  type ArchivePreviewResult,
  type ArchiveStatusFilter,
  type ArchiveTriggerType,
  type ArchivedAttendanceSummary,
  type DepartmentArchiveStat,
  type OfficeArchiveStat,
  type RunArchiveBody,
  type YearArchiveStat,
} from '@simad/shared/archive';

export type AlumniResumeRow = SharedAlumniResumeRow<Date>;
export type InstitutionArchiveStat = SharedInstitutionArchiveStat<Date>;
export type ArchiveAnalyticsSummary = SharedArchiveAnalyticsSummary<Date>;
