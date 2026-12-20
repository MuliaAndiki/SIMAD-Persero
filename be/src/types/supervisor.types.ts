/**
 * Types modul Supervisor.
 * Diturunkan dari base model (models.types.ts) memakai Utility Types.
 */
import type {
  IDepartment,
  IInternProfile,
  IInternship,
  ISupervisorAssignment,
  IUser,
} from './models.types';

export type SupervisorQuery = Partial<{
  page: number;
  limit: number;
  keyword: string;
  officeId: string;
  departmentId: string;
}>;

export type AssignInternBody = {
  internshipId: IInternship['id'];
};

export type SupervisorResponse = Pick<
  IUser,
  | 'id'
  | 'fullName'
  | 'email'
  | 'isActive'
  | 'avatarFileId'
  | 'createdAt'
  | 'officeId'
  | 'emailVerifiedAt'
  | 'lastLoginAt'
  | 'lastActiveAt'
> & {
  emailVerified: boolean;
  activeAssignmentsCount: number;
  departmentId: IUser['departmentId'];
  department?: Pick<IDepartment, 'id' | 'name' | 'code'> | null;
  officeLocation?: {
    id: string;
    name: string | null;
    address?: string | null;
    radiusMeter?: number | null;
  } | null;
};

export type SupervisorAssignmentEvaluationRef = {
  id: string;
  status: string;
  finalScore: number | null;
  grade: string | null;
  submittedAt: Date | null;
};

export type SupervisorAssignmentResponse = {
  id: ISupervisorAssignment['id'];
  internshipId: ISupervisorAssignment['internshipId'];
  supervisorId: ISupervisorAssignment['supervisorId'];
  assignedById: ISupervisorAssignment['assignedById'];
  assignedAt: ISupervisorAssignment['assignedAt'];
  endedAt: ISupervisorAssignment['endedAt'];
  isActive: ISupervisorAssignment['isActive'];
  internship: {
    id: IInternship['id'];
    status: IInternship['status'];
    actualStartDate: IInternship['actualStartDate'];
    actualEndDate: IInternship['actualEndDate'];
    intern: {
      id: IUser['id'];
      fullName: IUser['fullName'];
      email: IUser['email'];
      studentNumber: IInternProfile['studentNumber'] | null;
    } | null;
    department: Pick<IDepartment, 'id' | 'name'> | null;
    officeLocation?: { id: string; name: string | null } | null;
    evaluation?: SupervisorAssignmentEvaluationRef | null;
  } | null;
};

export type SupervisorDetailSummary = {
  totalAssignmentsCount: number;
  activeAssignmentsCount: number;
  completedInternshipsCount: number;
  evaluationsTotalCount: number;
  evaluationsFinalCount: number;
};

export type SupervisorDetailResponse = SupervisorResponse & {
  assignments: SupervisorAssignmentResponse[];
  pastAssignments: SupervisorAssignmentResponse[];
  summary: SupervisorDetailSummary;
};

export type SupervisorDashboardResponse = {
  totalAssignments: number;
  activeAssignments: number;
  activeInternships: number;
  todayAttendance: number;
  totalInterns: number;
  recentAssignments: SupervisorAssignmentResponse[];
};

export type CreateSupervisorBody = Pick<
  IUser,
  'fullName' | 'email' | 'departmentId' | 'officeId'
> & {
  password: string;
  bypassEmailVerification?: boolean;
};
export type UpdateSupervisorBody = Partial<Omit<CreateSupervisorBody, 'bypassEmailVerification'>> & {
  isActive?: boolean;
  emailVerified?: boolean;
};
