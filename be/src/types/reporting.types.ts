/**
 * Types modul Reporting (Backend).
 * Query & ringkasan laporan di-re-export dari `@simad/shared/reporting`.
 * Baris laporan dengan `Date` Prisma dipertahankan di file ini.
 */
import type { IAttendance, ICertificate, IInternship } from './models.types';

export type {
  CertificateReportQuery,
  CertificateRetentionFilter,
  DashboardReportData,
  InternshipReportQuery,
  ReportingQuery,
} from '@simad/shared/reporting';

/** Row laporan absensi — 26.1 Attendance Report. */
export type AttendanceReportRow = {
  date: IAttendance['attendanceDate'];
  intern: string;
  email: string;
  studentNumber: string;
  institution: string;
  department: string;
  office: string;
  checkInAt: IAttendance['checkInAt'];
  checkOutAt: IAttendance['checkOutAt'];
  checkInStatus: IAttendance['checkInStatus'];
  checkOutStatus: IAttendance['checkOutStatus'];
  status: IAttendance['attendanceStatus'];
  totalWorkMinutes: IAttendance['totalWorkMinutes'];
};

/** Row laporan peserta magang — 26.2 Internship Report. */
export type InternshipReportRow = {
  intern: string;
  email: string;
  studentNumber: string;
  institution: string;
  major: string;
  department: string;
  office: string;
  actualStartDate: IInternship['actualStartDate'];
  actualEndDate: IInternship['actualEndDate'];
  status: IInternship['status'];
  supervisor: string;
};

/** Row laporan sertifikat — 26.3 Certificate Report. */
export type CertificateReportRow = {
  id: ICertificate['id'];
  certificateNumber: string;
  verificationToken: string | null;
  intern: string;
  email: string;
  department: string;
  office: string;
  internshipStatus: IInternship['status'] | null;
  generatedAt: ICertificate['generatedAt'];
  fileExpiresAt: ICertificate['fileExpiresAt'];
  fileDeletedAt: ICertificate['fileDeletedAt'];
  generatedBy: string;
};
