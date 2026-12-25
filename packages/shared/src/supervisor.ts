/**
 * Kontrak bersama modul Supervisor (Backend & Frontend).
 */
import type { ISupervisorAssignment, IUser } from './models';

export interface SupervisorQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  officeId?: string;
  departmentId?: string;
}

export interface AssignInternBody {
  internshipId: string;
}

export interface SupervisorParams {
  supervisorId: string;
}

export interface SupervisorAssignmentParams {
  supervisorId: string;
  assignmentId: string;
}

export interface SupervisorAssignmentEvaluationRef<TDate = string> {
  id: string;
  status: string;
  finalScore: number | null;
  grade: string | null;
  submittedAt: TDate | null;
}

export interface SupervisorDetailSummary {
  totalAssignmentsCount: number;
  activeAssignmentsCount: number;
  completedInternshipsCount: number;
  evaluationsTotalCount: number;
  evaluationsFinalCount: number;
}

/** Referensi user (intern) yang di-embed di respons assignment. */
export interface SupervisorInternRef extends Pick<IUser, 'id' | 'fullName' | 'email'> {
  studentNumber: string | null;
}

/** Data satu supervisor JSON wire (GET /supervisors, GET /supervisors/:supervisorId). */
export interface SupervisorResponse
  extends Pick<IUser, 'id' | 'fullName' | 'email' | 'isActive' | 'createdAt'> {
  avatarFileId?: string | null;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  activeAssignmentsCount: number;
  departmentId: string | null;
  officeId: string | null;
  department?: { id: string; name: string; code?: string } | null;
  officeLocation?: {
    id: string;
    name: string | null;
    address?: string | null;
    radiusMeter?: number | null;
  } | null;
}

/** Data satu penugasan supervisor ke internship (JSON wire). */
export interface SupervisorAssignmentResponse
  extends Omit<
    ISupervisorAssignment,
    'internshipId' | 'supervisorId' | 'assignedById' | 'endedAt'
  > {
  internshipId: string;
  supervisorId: string;
  assignedById: string;
  endedAt?: string | null;
  internship: {
    id: string;
    status: string | null;
    actualStartDate: string | null;
    actualEndDate: string | null;
    intern: SupervisorInternRef | null;
    department: { id: string; name: string | null } | null;
    officeLocation?: { id: string; name: string | null } | null;
    evaluation?: SupervisorAssignmentEvaluationRef | null;
  } | null;
}

/** Detail supervisor JSON wire (GET /supervisors/:supervisorId). */
export interface SupervisorDetailResponse extends SupervisorResponse {
  assignments: SupervisorAssignmentResponse[];
  pastAssignments?: SupervisorAssignmentResponse[];
  summary?: SupervisorDetailSummary;
}

/** Dashboard supervisor JSON wire (GET /supervisors/dashboard). */
export interface SupervisorDashboardResponse {
  totalAssignments: number;
  activeAssignments: number;
  activeInternships: number;
  todayAttendance: number;
  totalInterns: number;
  recentAssignments: SupervisorAssignmentResponse[];
}

export interface CreateSupervisorBody {
  fullName: string;
  email: string;
  departmentId: string;
  officeId?: string;
  password?: string;
  bypassEmailVerification?: boolean;
}

export type UpdateSupervisorBody = Partial<
  Omit<CreateSupervisorBody, 'bypassEmailVerification'>
> & {
  isActive?: boolean;
  emailVerified?: boolean;
};
