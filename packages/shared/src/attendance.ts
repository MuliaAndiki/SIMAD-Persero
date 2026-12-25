/**
 * Sumber kebenaran tunggal (Single Source of Truth) untuk domain Attendance
 * pada Backend (ElysiaJS) dan Frontend (Next.js).
 * Source: docs/04-business-rules.md §14-21, docs/05-state-machine.md §13-20.
 */
import type {
  IAttendance,
  IAttendanceLog,
  IAttendanceOverride,
  IAttendanceViolation,
} from './models';

// ── Default jam operasional absensi (WIB / UTC+7) ────────────────────────────
export const DEFAULT_ATTENDANCE_HOURS = {
  checkInStart: '06:00',
  checkInEnd: '10:00',
  lateAfter: '08:00',
  checkOutStart: '16:00',
  checkOutEnd: '20:00',
} as const;

export const OVERRIDE_CHECK_IN_TIME_RANGE = { start: '08:00', end: '10:00' } as const;
export const OVERRIDE_CHECK_OUT_TIME_RANGE = { start: '17:00', end: '19:00' } as const;

// ── Check-in status (BR-ATT §19) ─────────────────────────────────────────────
export const CheckInStatus = {
  PRESENT: 'PRESENT',
  LATE: 'LATE',
  PENDING_REVIEW: 'PENDING_REVIEW',
  INVALID: 'INVALID',
  ABSENT: 'ABSENT',
} as const;
export type CheckInStatus = (typeof CheckInStatus)[keyof typeof CheckInStatus];

// ── Check-out status ─────────────────────────────────────────────────────────
export const CheckOutStatus = {
  COMPLETED: 'COMPLETED',
  PENDING_REVIEW: 'PENDING_REVIEW',
  INVALID: 'INVALID',
  ABSENT: 'ABSENT',
} as const;
export type CheckOutStatus = (typeof CheckOutStatus)[keyof typeof CheckOutStatus];

// ── Overall attendance status (§19) ──────────────────────────────────────────
export const AttendanceStatus = {
  PRESENT: 'PRESENT',
  LATE: 'LATE',
  COMPLETED: 'COMPLETED',
  PENDING_REVIEW: 'PENDING_REVIEW',
  INVALID: 'INVALID',
  ABSENT: 'ABSENT',
  HOLIDAY: 'HOLIDAY',
  WEEKEND: 'WEEKEND',
} as const;
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

// ── Attendance log actions ───────────────────────────────────────────────────
export const AttendanceLogAction = {
  CHECK_IN: 'CHECK_IN',
  CHECK_OUT: 'CHECK_OUT',
  OVERRIDE: 'OVERRIDE',
} as const;
export type AttendanceLogAction = (typeof AttendanceLogAction)[keyof typeof AttendanceLogAction];

// ── Hybrid attendance channel / method (GPS | RFID | CORRECTION | MANUAL) ────
export const AttendanceMethod = {
  GPS: 'GPS',
  RFID: 'RFID',
  CORRECTION: 'CORRECTION',
  MANUAL: 'MANUAL',
} as const;
export type AttendanceMethod = (typeof AttendanceMethod)[keyof typeof AttendanceMethod];

// ── Violation types (§21) ────────────────────────────────────────────────────
export const ViolationType = {
  FAKE_GPS: 'FAKE_GPS',
  OUTSIDE_GEOFENCE: 'OUTSIDE_GEOFENCE',
  MULTIPLE_CHECK_IN: 'MULTIPLE_CHECK_IN',
  MULTIPLE_DEVICE_LOGIN: 'MULTIPLE_DEVICE_LOGIN',
  LATE_ATTENDANCE: 'LATE_ATTENDANCE',
  EARLY_CHECK_OUT: 'EARLY_CHECK_OUT',
  DEVICE_MANIPULATION: 'DEVICE_MANIPULATION',
} as const;
export type ViolationType = (typeof ViolationType)[keyof typeof ViolationType];

// ── Violation severity ───────────────────────────────────────────────────────
export const ViolationSeverity = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;
export type ViolationSeverity = (typeof ViolationSeverity)[keyof typeof ViolationSeverity];

// ── Override type (BR-OVERRIDE-001) ──────────────────────────────────────────
export const OverrideType = {
  CHECK_IN: 'CHECK_IN',
  CHECK_OUT: 'CHECK_OUT',
  INVALID: 'INVALID',
} as const;
export type OverrideType = (typeof OverrideType)[keyof typeof OverrideType];

// ── Request Body / Params / Query DTOs ───────────────────────────────────────

export interface CheckInBody {
  latitude: number;
  longitude: number;
  accuracy: number;
  deviceId?: string;
  fakeGpsDetected?: boolean;
}

export interface CheckOutBody {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface OverrideAttendanceBody {
  /** Jenis override: CHECK_IN (atur jam masuk), CHECK_OUT (atur jam pulang), INVALID (batalkan/tandai curang). */
  type: OverrideType;
  /** Waktu override dalam format HH:mm (24 jam, WIB). Wajib untuk CHECK_IN/CHECK_OUT, diabaikan untuk INVALID. */
  time?: string;
  reason: string;
}

export interface AttendanceParams {
  attendanceId: string;
}

export interface AttendanceQuery {
  page?: number;
  limit?: number;
  month?: number;
  year?: number;
}

export interface AttendanceHistoryQuery {
  page?: number;
  limit?: number;
  month?: number;
  year?: number;
  internshipId?: string;
  status?: AttendanceStatus;
}

export interface AttendanceExportQuery {
  departmentId?: string;
  officeLocationId?: string;
  internshipId?: string;
  month?: number;
  year?: number;
  status?: string;
  search?: string;
  format?: string;
}

export interface SupervisorAttendanceQuery {
  date?: string;
}

// ── Wire Responses ───────────────────────────────────────────────────────────

/** Log check-in / check-out (detail absensi). */
export interface AttendanceLog
  extends Pick<IAttendanceLog, 'id' | 'insideGeofence' | 'fakeGpsDetected' | 'createdAt'> {
  action: 'CHECK_IN' | 'CHECK_OUT' | null;
  latitude: number | null;
  longitude: number | null;
  accuracyMeter: number | null;
  distanceMeter: number | null;
}

export interface AttendanceOfficeInfo {
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  radiusMeter: number;
}

export interface AttendanceSettingInfo {
  id?: string;
  officeLocationId?: string;
  checkInStart: string | null;
  checkInEnd: string | null;
  checkOutStart: string | null;
  checkOutEnd: string | null;
  lateAfter: string | null;
  allowWeekend?: boolean;
}

/** Data satu absensi (GET /attendance/me, GET /attendance/today, GET /attendance/:attendanceId). */
export interface AttendanceResponse
  extends Omit<IAttendance, 'checkInStatus' | 'checkOutStatus' | 'attendanceStatus'> {
  checkInStatus: CheckInStatus | null;
  checkOutStatus: CheckOutStatus | null;
  attendanceStatus: AttendanceStatus | null;
  checkInMethod?: AttendanceMethod | null;
  checkOutMethod?: AttendanceMethod | null;
  checkInDeviceId?: string | null;
  checkOutDeviceId?: string | null;
  logs?: AttendanceLog[];
  office?: AttendanceOfficeInfo | null;
  setting?: AttendanceSettingInfo | null;
}

/** Detail absensi (GET /attendance/:attendanceId) — menambahkan relasi. */
export interface AttendanceDetailResponse extends AttendanceResponse {
  intern?: { id: string; fullName: string; email: string } | null;
  department?: { id: string; name: string | null } | null;
  overrides?: Omit<IAttendanceOverride, 'attendanceId'>[];
  violations?: (Pick<IAttendanceViolation, 'id' | 'severity' | 'description' | 'createdAt'> & {
    type: string | null;
  })[];
}

/** Hasil override absensi (PATCH /attendance/:attendanceId/override). */
export interface OverrideAttendanceResponse extends Pick<IAttendanceOverride, 'attendanceId'> {
  previousStatus: AttendanceStatus | null;
  newStatus: AttendanceStatus | null;
}

/** Ringkasan absensi bulanan (GET /attendance/summary). */
export interface AttendanceSummaryResponse {
  month: number;
  year: number;
  total: number;
  present: number;
  late: number;
  completed: number;
  absent: number;
  invalid: number;
  pendingReview: number;
}

/** Baris dashboard supervisor per peserta (GET /attendance/supervisor). */
export interface AttendanceSupervisorRow {
  internship: {
    id: string | null;
    intern: { id: string; fullName: string; email: string } | null;
    department: { id: string; name: string | null } | null;
    status: string | null;
    startDate: string | null;
    endDate: string | null;
  };
  todayAttendance: AttendanceResponse | null;
}

/** Baris hasil export absensi (GET /attendance/export). */
export interface AttendanceExportRow {
  date: string;
  intern: string;
  email: string;
  department: string | null;
  office: string | null;
  checkIn: string | null;
  checkOut: string | null;
  checkInStatus: string | null;
  checkOutStatus: string | null;
  status: string | null;
  totalWorkMinutes: number | null;
}
