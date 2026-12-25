/**
 * Kontrak bersama modul Department (Backend & Frontend).
 */
import type { IDepartment } from './models';

export interface DepartmentQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface CreateDepartmentBody {
  code: string;
  name?: string;
  description?: string;
}

export interface UpdateDepartmentBody {
  code?: string;
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface DepartmentParams {
  departmentId: string;
}

/** Data satu departemen JSON wire (GET /departments, GET /departments/:departmentId). */
export interface DepartmentResponse
  extends Pick<
    IDepartment,
    'id' | 'code' | 'name' | 'description' | 'isActive' | 'createdAt' | 'updatedAt'
  > {}
