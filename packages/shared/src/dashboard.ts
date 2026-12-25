/**
 * Kontrak bersama modul Dashboard (Backend & Frontend).
 * Source: docs/07-api-specification.md §19, docs/04-business-rules.md §27.
 */
import type { ArchivedAttendanceSummary } from './archive';
import type {
  IActivityLog,
  IAttendance,
  ICertificate,
  IInternship,
  INotification,
} from './models';

export interface RecentActivityQuery {
  page?: number;
  limit?: number;
}

export type DashboardRole = 'INTERN' | 'HR_ADMIN' | 'SUPERVISOR' | 'RECEPTIONIST';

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

export interface InternAttendanceChartPoint {
  month: string;
  total: number;
  present: number;
  late: number;
  pendingReview: number;
  absent: number;
  invalid: number;
}

export interface HrDashboardResponse {
  pendingApplications: number;
  activeInternships: number;
  archivedInternships?: number;
  uniqueAlumniInstitutions?: number;
  attendanceToday: number;
  certificatesGenerated: number;
  totalSupervisors: number;
}

export interface SupervisorDashboardData {
  departmentParticipants: number;
  notCheckedIn: number;
  present: number;
  invalidAttendance: number;
}

export interface SupervisorAttendanceTrendPoint {
  date: string;
  hadir: number;
  tidakHadir: number;
}

export interface SupervisorAttendanceTrendQuery {
  days?: number;
}

export interface ReceptionistDepartmentAttendance {
  department: string;
  hadir: number;
  tidakHadir: number;
}

export interface ReceptionistDashboardData<TDate = string> {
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
    checkInAt: TDate | null;
    checkInStatus: string | null;
    checkInMethod?: string | null;
    attendanceStatus: string | null;
  }>;
}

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

export interface AttendanceTrendPoint {
  month: string;
  present: number;
  late: number;
  invalid: number;
}

export interface InternshipTrendPoint {
  month: string;
  started: number;
  completed: number;
}

export interface DepartmentDistributionPoint {
  department: string;
  internCount: number;
}

export interface ChartsResponse {
  attendanceTrend: AttendanceTrendPoint[];
  internshipTrend: InternshipTrendPoint[];
  departmentDistribution: DepartmentDistributionPoint[];
}

/** Data internship di dashboard intern (GET /dashboard/intern). */
export interface DashboardInternship
  extends Pick<IInternship, 'id' | 'status' | 'actualStartDate' | 'actualEndDate'> {
  archivedAt?: string | null;
  archiveTrigger?: string | null;
  archivedAttendanceSummary?: ArchivedAttendanceSummary | null;
  department: { id: string; name: string | null } | null;
  officeLocation: { id: string; name: string } | null;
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

/** Baris aktivitas terbaru (GET /dashboard/recent-activities). */
export interface RecentActivityResponse extends Pick<IActivityLog, 'id' | 'description'> {
  user: { id: string; fullName: string; email: string } | null;
  activity: string;
  createdAt: string;
}
