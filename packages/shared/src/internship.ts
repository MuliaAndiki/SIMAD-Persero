/**
 * Kontrak bersama modul Internship & Skill (Backend & Frontend).
 * Source: docs/07-api-specification.md §15, docs/05-state-machine.md §9.
 */
import type { MasterDataStatusValue } from './common';
import type {
  IInstitution,
  IInstitutionMajor,
  IInternProfile,
  IInternProfileSkill,
  IInternship,
  ISkill,
  IUser,
} from './models';

/** Internship status values matching Prisma schema comment & state machine. */
export const InternshipStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CERTIFICATE_GENERATED: 'CERTIFICATE_GENERATED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type InternshipStatusValue = (typeof InternshipStatus)[keyof typeof InternshipStatus];

/** Valid internship status transitions (current -> allowed next). */
export const INTERNSHIP_TRANSITIONS: Record<InternshipStatusValue, InternshipStatusValue[]> = {
  [InternshipStatus.PENDING]: [InternshipStatus.ACTIVE],
  [InternshipStatus.ACTIVE]: [InternshipStatus.COMPLETED],
  [InternshipStatus.COMPLETED]: [InternshipStatus.CERTIFICATE_GENERATED, InternshipStatus.ARCHIVED],
  [InternshipStatus.CERTIFICATE_GENERATED]: [InternshipStatus.ARCHIVED],
  [InternshipStatus.ARCHIVED]: [],
};

export interface InternshipParams {
  id: string;
}

/** PATCH /internships/:id/extend body */
export interface ExtendInternshipBody {
  newEndDate: string;
  reason?: string;
}

/** PATCH /internships/:id/start-date body */
export interface RescheduleStartDateBody {
  newStartDate: string;
  reason?: string;
}

/** PATCH /internships/:id/assign-supervisor body */
export interface AssignSupervisorBody {
  supervisorId: string;
}

/** PATCH /internships/:id/change-department body */
export interface ChangeDepartmentBody {
  departmentId: string;
  officeLocationId?: string;
}

/** GET /internships query */
export interface InternshipQuery {
  page?: number;
  limit?: number;
  status?: InternshipStatusValue;
  keyword?: string;
  departmentId?: string;
  officeLocationId?: string;
  officeId?: string;
  includeAttendance?: boolean | string;
}

/** PATCH /internships/:id/bypass-complete body (semua field opsional, khusus HR_ADMIN) */
export interface BypassCompleteInternshipBody {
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
}

// ── Skill DTOs ───────────────────────────────────────────────────────────────

export interface SkillQuery {
  search?: string;
  page?: number;
  limit?: number;
  verificationStatus?: string;
}

export interface CreateSkillBody {
  name: string;
  category: string;
  icon?: string | null;
}

export interface ProposeSkillBody {
  name: string;
  category: string;
  proficiency?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  attachToProfile?: boolean;
}

export interface UpdateSkillBody {
  name?: string;
  category?: string;
  icon?: string | null;
}

export type VerifySkillBody = UpdateSkillBody;

export interface MergeSkillBody {
  targetSkillId: string;
}

export interface AddSkillResponse {
  count: number;
}

export interface RemoveSkillParams {
  skillId: string;
}

export interface RemoveSkillResponse {
  count: number;
}

// ── Wire Responses & Profile DTOs ────────────────────────────────────────────

export interface InternshipUserRef extends Pick<IUser, 'id' | 'fullName' | 'email'> {}

export interface InternshipResponse extends Omit<IInternship, 'status'> {
  status: InternshipStatusValue | null;
  department?: { id: string; code: string; name: string | null } | null;
  officeLocation?: {
    id: string;
    name: string;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    radiusMeter?: number | null;
    attendanceSettings?: Array<{
      id?: string;
      checkInStart: string | null;
      checkInEnd: string | null;
      checkOutStart: string | null;
      checkOutEnd: string | null;
      lateAfter: string | null;
    }>;
  } | null;
  application?: {
    id: string;
    applicationNumber: string | null;
    status: string | null;
    requestedStartDate?: string | null;
    requestedEndDate?: string | null;
  } | null;
  internProfile: {
    id?: string;
    studentNumber?: string;
    institution: {
      id: string;
      name: string;
      shortName: string;
      province: string;
      logo: string;
      city: string;
    };
    user: {
      id: string;
      fullName: string;
      email?: string;
    };
    major: {
      id: string;
      name: string;
    };
  };
  supervisorAssignments?: {
    id: string;
    supervisor: InternshipUserRef;
    assignedAt: string | null;
  }[];
  attendances?: {
    id: string;
    attendanceDate: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    checkInStatus: string | null;
    checkOutStatus: string | null;
    attendanceStatus: string | null;
    notes?: string | null;
  }[];
}

export interface InternProfileResponse
  extends Omit<
    IInternProfile,
    | 'phone'
    | 'studentNumber'
    | 'address'
    | 'bio'
    | 'birthDate'
    | 'birthPlace'
    | 'emergencyContact'
    | 'gender'
    | 'userId'
    | 'institutionId'
    | 'majorId'
  > {
  phone: string | null;
  studentNumber: string | null;
  address: string | null;
  bio: string | null;
  birthDate: string | null;
  birthPlace: string | null;
  emergencyContact: string | null;
  gender: string | null;
  userId: string | null;
  institutionId: string | null;
  majorId: string | null;
}

export type CreateInternProfileResponse = [Pick<IInstitutionMajor, 'id'>, InternProfileResponse];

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

export type CreateInternProfileBody = PickMergeInternship;

export interface MyInternProfileResponse extends IInternProfile {
  major: IInstitutionMajor | null;
  institution: IInstitution | null;
  internships: IInternship[];
  profileSkills: IInternProfileSkill[];
}

export interface SkillResponse extends Pick<ISkill, 'id'> {
  name: string | null;
  category: string | null;
  icon?: string | null;
  verificationStatus?: MasterDataStatusValue;
  proposedByUserId?: string | null;
  proposedByUser?: {
    id: string;
    fullName: string;
    email: string;
  } | null;
  _count?: {
    internProfileSkills: number;
  };
  createdAt: string | null;
}

export interface ProposeSkillResult {
  skill: SkillResponse;
  outcome: 'PROPOSED' | 'ALREADY_VERIFIED' | 'ALREADY_PROPOSED';
  created: boolean;
  attached: boolean;
}

export interface MergeSkillResult {
  mergedFromId: string;
  targetSkillId: string;
  targetSkill: SkillResponse;
}

export type AddSkillItem = Pick<IInternProfileSkill, 'skillId' | 'proficiency'>;

export interface AddSkillBody {
  internProfileId: string;
  skills: AddSkillItem[];
}
