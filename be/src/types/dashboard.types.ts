/**
 * Types modul Dashboard (Backend).
 * Kontrak statistik & grafik bersama di-re-export dari `@simad/shared/dashboard`.
 * Tipe dengan `Date` Prisma dipertahankan di file ini.
 */
import type { ArchivedAttendanceSummary } from '@simad/shared/archive';
import type {
  InternAlumniResumeData,
  InternAttendanceChartPoint,
  ReceptionistDashboardData as SharedReceptionistDashboardData,
} from '@simad/shared/dashboard';
import type {
  IActivityLog,
  IAttendance,
  ICertificate,
  IDepartment,
  IInternship,
  INotification,
  INotificationRead,
  IOfficeLocation,
  IUser,
} from './models.types';

export type {
  AttendanceTrendPoint,
  ChartsResponse,
  DashboardRole,
  DashboardStatistics,
  DepartmentDistributionPoint,
  HrDashboardResponse,
  InternAlumniResumeData,
  InternAttendanceChartPoint,
  InternshipTrendPoint,
  RecentActivityQuery,
  ReceptionistDepartmentAttendance,
  SupervisorAttendanceTrendPoint,
  SupervisorAttendanceTrendQuery,
  SupervisorDashboardData,
} from '@simad/shared/dashboard';

export type ReceptionistDashboardData = SharedReceptionistDashboardData<Date | string>;

export type DashboardInternship = {
  id: IInternship['id'];
  status: IInternship['status'];
  actualStartDate: IInternship['actualStartDate'];
  actualEndDate: IInternship['actualEndDate'];
  archivedAt: IInternship['archivedAt'];
  archiveTrigger: IInternship['archiveTrigger'];
  archivedAttendanceSummary: ArchivedAttendanceSummary | null;
  department: Pick<IDepartment, 'id' | 'name'> | null;
  officeLocation: Pick<IOfficeLocation, 'id' | 'name'> | null;
};

export type DashboardAttendanceToday = {
  id: IAttendance['id'];
  attendanceDate: IAttendance['attendanceDate'];
  checkInAt: IAttendance['checkInAt'];
  checkOutAt: IAttendance['checkOutAt'];
  checkInStatus: IAttendance['checkInStatus'];
  checkOutStatus: IAttendance['checkOutStatus'];
  attendanceStatus: IAttendance['attendanceStatus'];
};

export type DashboardNotification = {
  id: INotification['id'];
  title: INotification['title'];
  message: INotification['message'];
  createdAt: INotification['createdAt'];
  readAt: INotificationRead['readAt'];
};

export type DashboardCertificate = {
  id: ICertificate['id'];
  certificateNumber: ICertificate['certificateNumber'];
  generatedAt: ICertificate['generatedAt'];
  verificationToken: ICertificate['verificationToken'];
  fileExpiresAt: ICertificate['fileExpiresAt'];
  fileDeletedAt: ICertificate['fileDeletedAt'];
  hasActiveFile: boolean;
};

export type InternDashboardResponse = {
  isArchived: boolean;
  internship: DashboardInternship | null;
  alumniResume: InternAlumniResumeData | null;
  todayAttendance: DashboardAttendanceToday | null;
  notifications: DashboardNotification[];
  certificate: DashboardCertificate | null;
  attendanceChart: InternAttendanceChartPoint[];
};

export type RecentActivityResponse = {
  id: IActivityLog['id'];
  user: Pick<IUser, 'id' | 'fullName' | 'email'> | null;
  activity: IActivityLog['activity'];
  description: IActivityLog['description'];
  createdAt: IActivityLog['createdAt'];
};
