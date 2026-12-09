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
> & {
  emailVerified: boolean;
  department?: Pick<IDepartment, 'id' | 'name' | 'code'> | null;
  officeLocation?: { id: string; name: string } | null;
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
