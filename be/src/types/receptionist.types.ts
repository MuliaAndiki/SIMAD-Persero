/**
 * Types modul Receptionist (Backend).
 * Query, schedule, & overview di-re-export dari `@simad/shared/receptionist`.
 */
import type {
  ReceptionistOfficeOverview,
  ReceptionistOfficeSchedule,
} from '@simad/shared/receptionist';
import type { IDepartment, IUser } from './models.types';

export type {
  ReceptionistOfficeOverview,
  ReceptionistOfficeSchedule,
  ReceptionistParams,
  ReceptionistQuery,
} from '@simad/shared/receptionist';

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
