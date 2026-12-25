/**
 * Kontrak bersama modul Receptionist (Backend & Frontend).
 */
import type { IUser } from './models';

export interface ReceptionistQuery {
  page?: number;
  limit?: number;
  officeId?: string;
  keyword?: string;
}

export interface ReceptionistParams {
  receptionistId: string;
}

export interface ReceptionistOfficeSchedule {
  checkInStart: string | null;
  checkInEnd: string | null;
  lateAfter: string | null;
  checkOutStart: string | null;
  checkOutEnd: string | null;
  allowWeekend: boolean;
  usingDefaultSchedule: boolean;
}

export interface ReceptionistOfficeOverview {
  activeInternsCount: number;
  pendingApplicationsCount: number;
  approvedApplicationsCount: number;
  totalInternsCount: number;
  departmentsCount: number;
  recordedActionsCount: number;
}

export interface ReceptionistResponse
  extends Pick<
    IUser,
    'id' | 'fullName' | 'email' | 'isActive' | 'createdAt' | 'officeId' | 'departmentId'
  > {
  avatarFileId?: string | null;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  department?: { id: string; name: string; code?: string } | null;
  officeLocation?: {
    id: string;
    name: string | null;
    address?: string | null;
    radiusMeter?: number | null;
  } | null;
}

export interface ReceptionistDetailResponse extends ReceptionistResponse {
  officeDepartments?: Array<{ id: string; name: string | null; code: string }>;
  officeAttendanceSetting?: ReceptionistOfficeSchedule | null;
  officeOverview?: ReceptionistOfficeOverview;
}

export interface CreateReceptionistBody {
  fullName: string;
  email: string;
  officeId: string;
  departmentId?: string;
  password?: string;
  bypassEmailVerification?: boolean;
}

export type UpdateReceptionistBody = Partial<
  Omit<CreateReceptionistBody, 'bypassEmailVerification'>
> & {
  isActive?: boolean;
  emailVerified?: boolean;
};
