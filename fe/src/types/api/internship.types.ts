/**
 * Tipe payload & respons modul Internship.
 *
 * Nama field payload disamakan dengan DTO backend (be/src/dtos/internship.dto.ts).
 * Bentuk data respons disamakan dengan controller backend
 * (be/src/controllers/InternshipController.ts).
 */

import type {
  IDepartment,
  IInstitution,
  IInstitutionMajor,
  IInternProfile,
  IInternProfileSkill,
  IInternship,
  ISkill,
  IUser,
  MasterDataStatusValue,
} from './model.type';

// ---------- Payload (request body / query / path params) ----------

/** Status magang — cocok dengan vocabulary backend (internship.types.ts). */
export type InternshipStatusValue =
  | 'PENDING'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CERTIFICATE_GENERATED'
  | 'ARCHIVED';

export interface InternshipParams {
  id: string;
}

export interface ExtendInternshipBody {
  newEndDate: string;
  reason?: string;
}

export interface RescheduleStartDateBody {
  newStartDate: string;
  reason?: string;
}

export interface AssignSupervisorBody {
  supervisorId: string;
}

export interface ChangeDepartmentBody {
  departmentId: string;
  officeLocationId?: string;
}

export interface InternshipQuery {
  page?: number;
  limit?: number;
  status?: InternshipStatusValue;
  keyword?: string;
  departmentId?: string;
  officeLocationId?: string;
  officeId?: string;
  includeAttendance?: boolean;
}

/** POST /internships/profile — Simpan data profil peserta magang (INTERN). */

// ---------- Response (data dari backend) ----------

/** Referensi user (intern / supervisor) yang di-embed di respons internship. */
export interface InternshipUserRef extends Pick<IUser, 'id' | 'fullName' | 'email'> {}

/** Data satu internship (GET /internships/me, GET /internships/:id). */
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

/** Data profil peserta magang (IInternProfile). */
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

/** Respons POST /internships/profile — [institutionMajor, internProfile]. */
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

/** Respons GET /internships/profile — data profil magang + relasi (major, institution, internships, profileSkills). */
export interface MyInternProfileResponse extends IInternProfile {
  major: IInstitutionMajor | null;
  institution: IInstitution | null;
  internships: IInternship[];
  profileSkills: IInternProfileSkill[];
}

// ---------- Skill (GET /internships/skill & POST /internships/add-skills) ----------

/** Query GET /internships/skill — pencarian & paginasi skill. */
export interface SkillQuery {
  search?: string;
  page?: number;
  limit?: number;
  verificationStatus?: string;
}

/** Data satu skill dari GET /internships/skill (field nullable mengikuti Prisma String?). */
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

export interface ProposeSkillResult {
  skill: SkillResponse;
  outcome: 'PROPOSED' | 'ALREADY_VERIFIED' | 'ALREADY_PROPOSED';
  created: boolean;
  attached: boolean;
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

export interface MergeSkillResult {
  mergedFromId: string;
  targetSkillId: string;
  targetSkill: SkillResponse;
}

/** Satu item skill di dalam body POST /internships/add-skills. */
export type AddSkillItem = Pick<IInternProfileSkill, 'skillId' | 'proficiency'>;

/** Body POST /internships/add-skills — kirim banyak skill sekaligus (bulk). */
export interface AddSkillBody {
  internProfileId: string;
  skills: AddSkillItem[];
}

/** Respons POST /internships/add-skills — jumlah record yang ditulis (createMany). */
export interface AddSkillResponse {
  count: number;
}

/** Parameter DELETE /internships/remove-skill/:skillId */
export interface RemoveSkillParams {
  skillId: string;
}

/** Respons DELETE /internships/remove-skill/:skillId */
export interface RemoveSkillResponse {
  count: number;
}
