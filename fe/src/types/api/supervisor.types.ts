/**
 * Tipe payload & respons modul Supervisor.
 *
 * Nama field payload disamakan dengan DTO backend (be/src/dtos/supervisor.dto.ts).
 * Bentuk data respons disamakan dengan controller backend
 * (be/src/controllers/SupervisorController.ts).
 */

import type { ISupervisorAssignment, IUser } from './model.type';

// ---------- Payload (request body / query / path params) ----------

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

// ---------- Response (data dari backend) ----------

/** Referensi user (intern) yang di-embed di respons assignment. */
export interface SupervisorInternRef extends Pick<IUser, 'id' | 'fullName' | 'email'> {
  studentNumber: string | null;
}

/** Data satu supervisor (GET /supervisors, GET /supervisors/:supervisorId). */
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

export interface SupervisorAssignmentEvaluationRef {
  id: string;
  status: string;
  finalScore: number | null;
  grade: string | null;
  submittedAt: string | null;
}

/** Data satu penugasan supervisor ke internship. */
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

export interface SupervisorDetailSummary {
  totalAssignmentsCount: number;
  activeAssignmentsCount: number;
  completedInternshipsCount: number;
  evaluationsTotalCount: number;
  evaluationsFinalCount: number;
}

/** Detail supervisor (GET /supervisors/:supervisorId) — termasuk bimbingan aktif, riwayat & ringkasan. */
export interface SupervisorDetailResponse extends SupervisorResponse {
  assignments: SupervisorAssignmentResponse[];
  pastAssignments?: SupervisorAssignmentResponse[];
  summary?: SupervisorDetailSummary;
}

/** Dashboard supervisor (GET /supervisors/dashboard). */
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
