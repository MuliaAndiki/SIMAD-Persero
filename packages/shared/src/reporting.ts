/**
 * Kontrak bersama modul Reporting (Backend & Frontend).
 * Source: docs/07-api-specification.md §26, docs/04-business-rules.md §28.
 */
import type { IAttendance, ICertificate, IInternship } from './models';

export interface ReportingQuery {
  officeLocationId?: string;
  departmentId?: string;
  internshipId?: string;
  month?: number;
  year?: number;
  format?: string;
  page?: number;
  limit?: number;
}

export interface InternshipReportQuery {
  status?: string;
  officeLocationId?: string;
  departmentId?: string;
  search?: string;
}

export type CertificateRetentionFilter = 'ALL' | 'ACTIVE' | 'WARNING' | 'EXPIRED';

export interface CertificateReportQuery {
  departmentId?: string;
  officeLocationId?: string;
  internshipStatus?: string;
  retentionStatus?: CertificateRetentionFilter;
  search?: string;
}

export interface DashboardReportData {
  totalDepartments: number;
  totalOffices: number;
  totalInterns: number;
  totalApplications: number;
  pendingApplications: number;
  approvedApplications: number;
  activeInternships: number;
  completedInternships: number;
  archivedInternships?: number;
  uniqueAlumniInstitutions?: number;
  totalSupervisors: number;
  totalAttendance: number;
  attendanceToday: number;
  certificatesGenerated: number;
}

/** Baris laporan absensi JSON wire (GET /reports/attendance). */
export interface AttendanceReportRow
  extends Pick<
    IAttendance,
    'checkInAt' | 'checkOutAt' | 'checkInStatus' | 'checkOutStatus' | 'totalWorkMinutes'
  > {
  date: string;
  intern: string;
  email: string;
  studentNumber: string;
  institution: string;
  department: string;
  office: string;
  checkInMethod?: string | null;
  checkOutMethod?: string | null;
  status: string | null;
}

/** Baris laporan peserta magang JSON wire (GET /reports/internships). */
export interface InternshipReportRow
  extends Pick<IInternship, 'actualStartDate' | 'actualEndDate' | 'status'> {
  intern: string;
  email: string;
  studentNumber: string;
  institution: string;
  major: string;
  department: string;
  office: string;
  supervisor: string;
}

/** Baris laporan sertifikat JSON wire (GET /reports/certificates). */
export interface CertificateReportRow
  extends Pick<ICertificate, 'certificateNumber' | 'generatedAt'> {
  id: string;
  intern: string;
  email: string;
  department: string;
  office?: string;
  internshipStatus?: string | null;
  generatedBy: string;
  verificationToken: string | null;
  fileExpiresAt: string | null;
  fileDeletedAt: string | null;
}
