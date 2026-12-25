/**
 * Types modul Internship (Backend).
 * Enum, transisi state machine, dan DTO request/query di-re-export dari `@simad/shared/internship`.
 * Tipe turunan ORM (`Date` / `IInternship` Prisma) dipertahankan di file ini.
 */
import type {
  IInstitutionMajor,
  IInternProfile,
  IInternProfileSkill,
  IInternship,
} from './models.types';

export {
  INTERNSHIP_TRANSITIONS,
  InternshipStatus,
  type AddSkillResponse,
  type AssignSupervisorBody,
  type BypassCompleteInternshipBody,
  type ChangeDepartmentBody,
  type CreateSkillBody,
  type ExtendInternshipBody,
  type InternshipParams,
  type InternshipQuery,
  type InternshipStatusValue,
  type MergeSkillBody,
  type ProposeSkillBody,
  type RemoveSkillParams,
  type RemoveSkillResponse,
  type RescheduleStartDateBody,
  type SkillQuery,
  type UpdateSkillBody,
  type VerifySkillBody,
} from '@simad/shared/internship';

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
