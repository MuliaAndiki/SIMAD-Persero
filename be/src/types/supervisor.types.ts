/**
 * Types modul Supervisor (Backend).
 * Query, params, & summary di-re-export dari `@simad/shared/supervisor`.
 */
import type {
  SupervisorAssignmentEvaluationRef as SharedSupervisorAssignmentEvaluationRef,
  SupervisorDetailSummary,
} from '@simad/shared/supervisor';
import type {
  IDepartment,
  IInternProfile,
  IInternship,
  ISupervisorAssignment,
  IUser,
} from './models.types';

export type {
  AssignInternBody,
  SupervisorAssignmentParams,
  SupervisorDetailSummary,
  SupervisorParams,
  SupervisorQuery,
} from '@simad/shared/supervisor';

export type SupervisorAssignmentEvaluationRef = SharedSupervisorAssignmentEvaluationRef<Date>;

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

export type UpdateSupervisorBody = Partial<
  Omit<CreateSupervisorBody, 'bypassEmailVerification'>
> & {
  isActive?: boolean;
  emailVerified?: boolean;
};
