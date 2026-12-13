/**
 * Tipe payload & respons modul Dashboard.
 *
 * Nama field query disamakan dengan DTO backend (be/src/dtos/dashboard.dto.ts).
 * Bentuk data respons disamakan dengan controller backend
 * (be/src/controllers/DashboardController.ts).
 */

import type {
  IActivityLog,
  IAttendance,
  ICertificate,
  IInternship,
  INotification,
} from './model.type';

// ---------- Payload (query) ----------

export interface RecentActivityQuery {
  page?: number;
  limit?: number;
}

/** Role pengguna yang menentukan varian dashboard (GET /dashboard/:role). */
export type DashboardRole = 'INTERN' | 'HR_ADMIN' | 'SUPERVISOR' | 'RECEPTIONIST';

// ---------- Response (data dari backend) ----------

/** Respons dashboard receptionist (GET /receptionist/dashboard). */
export interface ReceptionistDepartmentAttendance {
  department: string;
  hadir: number;
  tidakHadir: number;
}

export interface ReceptionistDashboardData {
  activeInternsCount: number;
  presentTodayCount: number;
  pendingCheckInCount: number;
  departmentAttendance: ReceptionistDepartmentAttendance[];
  recentAttendances: Array<{
    id: string;
    internName: string;
    internEmail: string;
    departmentName: string | null;
    officeName: string | null;
    checkInAt: string | null;
    checkInStatus: string | null;
    attendanceStatus: string | null;
  }>;
}

// ---------- Response (data dari backend) ----------

/** Data internship di dashboard intern (GET /dashboard/intern). */
export interface DashboardInternship
  extends Pick<IInternship, 'id' | 'status' | 'actualStartDate' | 'actualEndDate'> {
  archivedAt?: string | null;
  archiveTrigger?: string | null;
  archivedAttendanceSummary?: ArchivedAttendanceSummary | null;
  department: { id: string; name: string | null } | null;
  officeLocation: { id: string; name: string } | null;
}

export interface ArchivedAttendanceSummary {
  totalWorkdays: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  invalidCount: number;
  pendingReviewCount: number;
  attendanceRatePercent: number;
  durationDays: number;
  capturedAt: string;
}

export interface InternAlumniResumeData {
  studentNumber: string;
  institutionName: string;
  majorName: string;
  mentorName: string;
  durationDays: number;
  durationMonths: number;
  attendanceSummary: ArchivedAttendanceSummary | null;
  evaluation: {
    disciplineScore: number;
    responsibilityScore: number;
    teamworkScore: number;
    communicationScore: number;
    technicalScore: number;
    initiativeScore: number;
    finalScore: number;
    grade: string | null;
    gradePredicate: string;
    comments: string | null;
  } | null;
}

/** Absensi hari ini di dashboard intern. */
export interface DashboardAttendanceToday
  extends Pick<
    IAttendance,
    | 'id'
    | 'attendanceDate'
    | 'checkInAt'
    | 'checkOutAt'
    | 'checkInStatus'
    | 'checkOutStatus'
    | 'attendanceStatus'
  > {}

/** Notifikasi di dashboard intern. */
export interface DashboardNotification extends Pick<INotification, 'id' | 'title' | 'message'> {
  createdAt: string;
  readAt: string | null;
}

/** Sertifikat di dashboard intern. */
export interface DashboardCertificate extends Pick<ICertificate, 'id' | 'certificateNumber'> {
  generatedAt: string;
  verificationToken: string | null;
  fileExpiresAt: string | null;
  fileDeletedAt: string | null;
  hasActiveFile: boolean;
}

/** Titik grafik kehadiran bulanan intern (GET /dashboard/intern). */
export interface InternAttendanceChartPoint {
  month: string;
  total: number;
  present: number;
  late: number;
  pendingReview: number;
  absent: number;
  invalid: number;
}

/** Respons dashboard intern (GET /dashboard/intern). */
export interface InternDashboardResponse {
  isArchived?: boolean;
  internship: DashboardInternship | null;
  alumniResume?: InternAlumniResumeData | null;
  todayAttendance: DashboardAttendanceToday | null;
  notifications: DashboardNotification[];
  certificate: DashboardCertificate | null;
  attendanceChart?: InternAttendanceChartPoint[];
}

/** Respons dashboard HR (GET /dashboard/hr). */
export interface HrDashboardResponse {
  pendingApplications: number;
  activeInternships: number;
  archivedInternships?: number;
  uniqueAlumniInstitutions?: number;
  attendanceToday: number;
  certificatesGenerated: number;
  totalSupervisors: number;
}

/** Respons dashboard supervisor (GET /dashboard/supervisor). */
export interface SupervisorDashboardData {
  departmentParticipants: number;
  notCheckedIn: number;
  present: number;
  invalidAttendance: number;
}

/** Titik tren absensi harian supervisor (GET /supervisor/dashboard/attendance-trend). */
export interface SupervisorAttendanceTrendPoint {
  date: string;
  hadir: number;
  tidakHadir: number;
}

/** Query tren absensi supervisor. */
export interface SupervisorAttendanceTrendQuery {
  days?: number;
}

/** Statistik dashboard (GET /dashboard/statistics). */
export interface DashboardStatistics {
  totalUsers: number;
  totalInterns: number;
  totalDepartments: number;
  totalOffices: number;
  totalApplications: number;
  approvedApplications: number;
  pendingApplications: number;
  activeInternships: number;
  completedInternships: number;
  totalSupervisors: number;
  totalAttendance: number;
  attendanceToday: number;
  certificatesGenerated: number;
}

/** Titik tren absensi (GET /dashboard/charts). */
export interface AttendanceTrendPoint {
  month: string;
  present: number;
  late: number;
  invalid: number;
}

/** Titik tren magang (GET /dashboard/charts). */
export interface InternshipTrendPoint {
  month: string;
  started: number;
  completed: number;
}

/** Titik distribusi departemen (GET /dashboard/charts). */
export interface DepartmentDistributionPoint {
  department: string;
  internCount: number;
}

/** Respons grafik dashboard (GET /dashboard/charts). */
export interface ChartsResponse {
  attendanceTrend: AttendanceTrendPoint[];
  internshipTrend: InternshipTrendPoint[];
  departmentDistribution: DepartmentDistributionPoint[];
}

/** Baris aktivitas terbaru (GET /dashboard/recent-activities). */
export interface RecentActivityResponse extends Pick<IActivityLog, 'id' | 'description'> {
  user: { id: string; fullName: string; email: string } | null;
  activity: string;
  createdAt: string;
}
