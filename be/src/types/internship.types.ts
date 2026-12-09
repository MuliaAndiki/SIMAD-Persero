// Types for the Internship module.
// Diturunkan dari base model (models.types.ts) memakai Utility Types.
// Source: docs/07-api-specification.md §15, docs/05-state-machine.md §9
import type {
  IDepartment,
  IInstitutionMajor,
  IInternship,
  IInternProfile,
  IInternProfileSkill,
  IOfficeLocation,
  IUser,
} from './models.types';

/** Internship status values matching Prisma schema comment & state machine. */
export const InternshipStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CERTIFICATE_GENERATED: 'CERTIFICATE_GENERATED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type InternshipStatusValue = (typeof InternshipStatus)[keyof typeof InternshipStatus];

/** Valid internship status transitions (current → allowed next). */
export const INTERNSHIP_TRANSITIONS: Record<InternshipStatusValue, InternshipStatusValue[]> = {
  [InternshipStatus.PENDING]: [InternshipStatus.ACTIVE],
  [InternshipStatus.ACTIVE]: [InternshipStatus.COMPLETED],
  [InternshipStatus.COMPLETED]: [InternshipStatus.CERTIFICATE_GENERATED, InternshipStatus.ARCHIVED],
  [InternshipStatus.CERTIFICATE_GENERATED]: [InternshipStatus.ARCHIVED],
  [InternshipStatus.ARCHIVED]: [],
};

/** PATCH /internships/:id/extend body */
export type ExtendInternshipBody = {
  /** ISO date string (API layer) — disimpan sebagai Date di DB. */
  newEndDate: string;
  reason?: string;
};

/** PATCH /internships/:id/start-date body */
export type RescheduleStartDateBody = {
  /** ISO date string (API layer) — disimpan sebagai Date di DB. */
  newStartDate: string;
  reason?: string;
};

/** PATCH /internships/:id/assign-supervisor body */
export type AssignSupervisorBody = {
  supervisorId: IUser['id'];
};

/** PATCH /internships/:id/change-department body */
export type ChangeDepartmentBody = {
  departmentId: IDepartment['id'];
  officeLocationId?: IOfficeLocation['id'];
};

/** GET /internships query */
export type InternshipQuery = Partial<{
  page: number;
  limit: number;
  status: InternshipStatusValue;
  keyword: string;
  departmentId: string;
  officeLocationId: string;
  officeId: string;
  includeAttendance: boolean | string;
}>;

export type PickCreateInternshipProfile = Pick<
  IInternProfile,
  | 'address'
  | 'bio'
  | 'birthDate'
  | 'birthPlace'
  | 'emergencyContact'
  | 'gender'
  | 'phone'
  | 'studentNumber'
  | 'userId'
  | 'majorId'
  | 'institutionId'
  | 'id'
>;

export type PickCreateInternshipMajor = Pick<IInstitutionMajor, 'name' | 'institutionId'>;

export type PickMergeInternship = PickCreateInternshipProfile & PickCreateInternshipMajor;

export type AddSkillItem = Pick<IInternProfileSkill, 'skillId' | 'proficiency'>;

/** Body POST /internships/add-skills — kirim banyak skill sekaligus (bulk). */
export type AddSkillsBody = {
  internProfileId: string;
  skills: AddSkillItem[];
};

/** PATCH /internships/:id/bypass-complete body (semua field opsional, khusus HR_ADMIN) */
export type BypassCompleteInternshipBody = {
  /** Jam check-in WIB format HH:mm (default: "07:55", tepat waktu <= 08:00 WIB) */
  checkInTime?: string;
  /** Jam check-out WIB format HH:mm (default: "17:05", window 17:00-20:00 WIB) */
  checkOutTime?: string;
  /** Catatan/alasan bypass untuk InternshipStatusHistory & AuditLog */
  reason?: string;
  /** Buat baris AttendanceLog CHECK_IN & CHECK_OUT (default: true) */
  includeAttendanceLogs?: boolean;
  /** Timpa baris hari kerja yang sudah COMPLETED/LATE (default: false) */
  overwriteExisting?: boolean;
};

export type BypassCompleteInternshipResult = {
  internship: IInternship & { quotaId?: string | null };
  summary: {
    totalRecords: number;
    updatedWorkdays: number;
    alreadyCompleted: number;
    skippedNonWorkingDays: number;
    logsCreated: number;
    checkInTimeWib: string;
    checkOutTimeWib: string;
  };
  nextSteps: {
    readyForEvaluation: boolean;
    readyForCertificateAfterEvaluation: boolean;
    assignedSupervisorId: string | null;
  };
};
