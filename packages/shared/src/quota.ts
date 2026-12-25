/**
 * Kontrak bersama modul Internship Quota & Availability (Backend & Frontend).
 */

export interface DepartmentAllocationInput {
  departmentId: string;
  capacity: number;
  notes?: string;
}

export interface CreateQuotaBody {
  officeLocationId: string;
  totalCapacity: number;
  notes?: string;
  isActive?: boolean;
  allocations?: DepartmentAllocationInput[];
}

export interface UpdateQuotaBody {
  totalCapacity?: number;
  notes?: string;
  isActive?: boolean;
  allocations?: DepartmentAllocationInput[];
}

export interface QuotaQuery {
  page?: number;
  limit?: number;
  officeLocationId?: string;
  departmentId?: string;
  isActive?: boolean | string;
}

export interface QuotaAvailabilityQuery {
  officeLocationId?: string;
  departmentId?: string;
  startDate?: string;
  endDate?: string;
  includeOccupants?: boolean | string;
}

export interface QuotaOccupantItem {
  internshipId: string;
  internName: string;
  studentNumber: string | null;
  departmentId: string | null;
  departmentName: string;
  departmentCode: string | null;
  status: 'PENDING' | 'ACTIVE';
  actualStartDate: string;
  actualEndDate: string;
  overlapsRequestedPeriod: boolean;
}

export interface DepartmentAvailabilityInfo {
  departmentId: string;
  departmentName: string;
  departmentCode: string;
  allocatedCapacity: number;
  occupied: number;
  available: number;
  earliestEndDate?: string | null;
  nextAvailableDate?: string | null;
}

export interface OfficeAvailabilityItem {
  officeLocationId: string;
  officeName: string;
  totalCapacity: number;
  totalOccupied: number;
  totalAvailable: number;
  isAvailable: boolean;
  earliestEndDate?: string | null;
  departments: DepartmentAvailabilityInfo[];
}

export interface QuotaAvailabilityResult {
  officeLocationId?: string;
  officeName?: string;
  totalCapacity: number;
  totalOccupied: number;
  totalAvailable: number;
  isAvailable: boolean;
  quotaId?: string;
  departmentId?: string;
  hasDepartmentAllocation?: boolean;
  departmentCapacity?: number;
  departmentOccupied?: number;
  departmentAvailable?: number;
  earliestEndDate?: string | null;
  nextAvailableDate?: string | null;
  departmentEarliestEndDate?: string | null;
  departmentNextAvailableDate?: string | null;
  occupants?: QuotaOccupantItem[];
  departments?: DepartmentAvailabilityInfo[];
  offices?: OfficeAvailabilityItem[];
}

export interface DepartmentAllocationItem {
  id?: string;
  departmentId: string;
  capacity: number;
  notes?: string | null;
  department?: {
    id: string;
    name: string | null;
    code: string | null;
  } | null;
}

export interface QuotaItem {
  id: string;
  officeLocationId: string;
  totalCapacity: number;
  isActive: boolean;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  officeLocation?: {
    id: string;
    name: string | null;
    address?: string | null;
  } | null;
  departmentAllocations?: DepartmentAllocationItem[];
}
