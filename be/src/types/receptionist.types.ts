import type { IDepartment, IUser } from './models.types';

export type ReceptionistQuery = Partial<{
  page: number;
  limit: number;
  officeId: string;
  keyword: string;
}>;

export type ReceptionistResponse = Pick<
  IUser,
  | 'id'
  | 'fullName'
  | 'email'
  | 'isActive'
  | 'avatarFileId'
  | 'createdAt'
  | 'officeId'
  | 'departmentId'
  | 'emailVerifiedAt'
  | 'lastLoginAt'
  | 'lastActiveAt'
> & {
  emailVerified: boolean;
  department?: Pick<IDepartment, 'id' | 'name' | 'code'> | null;
  officeLocation?: {
    id: string;
    name: string | null;
    address?: string | null;
    radiusMeter?: number | null;
  } | null;
};

export type ReceptionistOfficeSchedule = {
  checkInStart: string | null;
  checkInEnd: string | null;
  lateAfter: string | null;
  checkOutStart: string | null;
  checkOutEnd: string | null;
  allowWeekend: boolean;
  usingDefaultSchedule: boolean;
};

export type ReceptionistOfficeOverview = {
  activeInternsCount: number;
  pendingApplicationsCount: number;
  approvedApplicationsCount: number;
  totalInternsCount: number;
  departmentsCount: number;
  recordedActionsCount: number;
};

export type ReceptionistDetailResponse = ReceptionistResponse & {
  officeDepartments: Array<Pick<IDepartment, 'id' | 'name' | 'code'>>;
  officeAttendanceSetting: ReceptionistOfficeSchedule | null;
  officeOverview: ReceptionistOfficeOverview;
};

export type CreateReceptionistBody = Pick<IUser, 'fullName' | 'email' | 'officeId'> & {
  password: string;
  departmentId?: string | null;
  bypassEmailVerification?: boolean;
};

export type UpdateReceptionistBody = Partial<
  Omit<CreateReceptionistBody, 'bypassEmailVerification'>
> & {
  isActive?: boolean;
  emailVerified?: boolean;
};
