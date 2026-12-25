/**
 * Kontrak bersama modul Office Location (Backend & Frontend).
 */
import type { AttendanceSettingInfo } from './attendance';
import type { IOfficeLocation } from './models';

export interface AttendanceSettingInput {
  checkInStart?: string | null;
  checkInEnd?: string | null;
  checkOutStart?: string | null;
  checkOutEnd?: string | null;
  lateAfter?: string | null;
  allowWeekend?: boolean;
}

export interface OfficeQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  departmentId?: string;
}

export interface CreateOfficeBody {
  /** Banyak-ke-banyak: kantor dapat melayani beberapa departemen sekaligus. */
  departmentIds?: string[];
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  radiusMeter: number;
  attendanceSetting?: AttendanceSettingInput;
}

export type UpdateOfficeBody = Partial<CreateOfficeBody>;

export interface OfficeParams {
  officeId: string;
}

/** Referensi departemen ringkas yang disertakan backend di dalam kantor. */
export interface OfficeDepartmentRef {
  id: string;
  name: string;
  code?: string | null;
}

/** Data satu lokasi kantor JSON wire (GET /offices, GET /offices/:officeId). */
export interface OfficeResponse
  extends Omit<IOfficeLocation, 'latitude' | 'longitude' | 'radiusMeter'> {
  /** Daftar departemen yang dilayani kantor (banyak-ke-banyak). */
  departments: OfficeDepartmentRef[];
  latitude: number | null;
  longitude: number | null;
  radiusMeter: number;
  attendanceSetting?: AttendanceSettingInfo | null;
  // biome-ignore lint/suspicious/noExplicitAny: struktur kuota dinamis kompatibel dengan consumer FE eksisting
  internshipQuotas?: any[];
}
