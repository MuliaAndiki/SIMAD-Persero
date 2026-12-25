/**
 * WIRE BASE MODEL TYPES — representasi JSON HTTP 1:1 dari skema Prisma SIMAD.
 *
 * Sumber kebenaran tunggal untuk bentuk data JSON wire (tanggal sebagai ISO string,
 * Decimal sebagai string | number, BigInt sebagai number | string).
 * Catatan: tipe internal ORM Prisma (`Date`, `Prisma.Decimal`, `bigint`) tetap
 * berada di `be/src/types/models.types.ts`.
 */
import type { MasterDataStatusValue } from './common';

/** Tipe Decimal dari database dikonversi ke string | number di JSON. */
export type WireDecimal = string | number;

/** Tipe Json dari database dikonversi ke unknown/any di JSON. */
// biome-ignore lint/suspicious/noExplicitAny: kontrak JSON dinamis kompatibel dengan consumer FE eksisting
export type WireJson = any;

// ── Auth & Access ────────────────────────────────────────────────────────────

export interface IUser {
  id: string;
  fullName: string;
  email: string;
  password: string;
  avatarFileId: string;
  emailVerified: boolean;
  emailVerifiedAt: string;
  lastLoginAt: string;
  lastActiveAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
  deletedAt: string;
  departmentId: string | null;
  officeId: string | null;
}

export interface IRole {
  id: string;
  code: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface IUserRole {
  userId: string;
  roleId: string;
  assignedAt: string;
  assignedById: string;
}

export interface IRefreshToken {
  id: string;
  userId: string;
  token: string;
  expiresAt: string;
  revokedAt: string;
  createdAt: string;
}

// ── Master Data ──────────────────────────────────────────────────────────────

export interface IEducationLevel {
  id: string;
  code: string;
  name: string;
  createdAt: string;
}

export interface IInstitution {
  id: string;
  educationLevelId: string;
  name: string;
  shortName: string;
  province: string;
  city: string;
  logo: string;
  verificationStatus?: MasterDataStatusValue;
  proposedByUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IInstitutionMajor {
  id: string;
  institutionId: string;
  name: string;
  createdAt: string;
}

export interface ISkill {
  id: string;
  name: string;
  category: string;
  icon?: string | null;
  verificationStatus?: MasterDataStatusValue;
  proposedByUserId?: string | null;
  createdAt: string;
}

export interface IDepartment {
  id: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IOfficeLocation {
  id: string;
  name: string;
  address: string;
  latitude: WireDecimal;
  longitude: WireDecimal;
  radiusMeter: number;
  createdAt: string;
  updatedAt: string;
}

export interface IAttendanceSetting {
  id: string;
  officeLocationId: string;
  checkInStart: string;
  checkInEnd: string;
  checkOutStart: string;
  checkOutEnd: string;
  lateAfter: string;
  allowWeekend: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ICertificateTemplate {
  id: string;
  name: string;
  templateFileId: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

// ── Internship ───────────────────────────────────────────────────────────────

export interface IInternProfile {
  id: string;
  userId: string;
  studentNumber: string;
  institutionId: string | null;
  majorId: string | null;
  phone: string;
  emergencyContact: string;
  address: string;
  birthPlace: string;
  birthDate: string;
  gender: string;
  bio: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string;
}

export interface IInternProfileSkill {
  internProfileId: string;
  skillId: string;
  proficiency: string;
  createdAt: string;
  skill?: ISkill;
}

export interface IInternshipApplication {
  id: string;
  internProfileId: string;
  applicationNumber: string;
  introductionLetterFileId: string | null;
  requestedStartDate: string;
  requestedEndDate: string;
  motivation: string;
  officeLocationId: string | null;
  status: string;
  reviewedById: string;
  reviewedAt: string;
  rejectionReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface IInternship {
  id: string;
  applicationId: string;
  internProfileId: string;
  departmentId: string;
  officeLocationId: string;
  actualStartDate: string;
  actualEndDate: string;
  status: string;
  onboardingCompleted: boolean;
  completedAt: string;
  archivedAt?: string | null;
  archiveTrigger?: string | null;
  archivedAttendanceSummary?: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface ISupervisorAssignment {
  id: string;
  internshipId: string;
  supervisorId: string;
  assignedById: string;
  assignedAt: string;
  endedAt: string;
  isActive: boolean;
}

export interface IOnboardingHistory {
  id: string;
  internshipId: string;
  accepted: boolean;
  acceptedAt: string;
  ipAddress: string;
  userAgent: string;
}

export interface IInternshipStatusHistory {
  id: string;
  internshipId: string;
  oldStatus: string;
  newStatus: string;
  changedById: string;
  notes: string;
  createdAt: string;
}

// ── Attendance ───────────────────────────────────────────────────────────────

export interface IAttendance {
  id: string;
  internshipId: string;
  attendanceDate: string;
  checkInAt: string;
  checkOutAt: string;
  checkInStatus: string;
  checkOutStatus: string;
  checkInMethod?: string | null;
  checkOutMethod?: string | null;
  checkInDeviceId?: string | null;
  checkOutDeviceId?: string | null;
  attendanceStatus: string;
  totalWorkMinutes: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface IAttendanceLog {
  id: string;
  attendanceId: string;
  action: string;
  latitude: WireDecimal;
  longitude: WireDecimal;
  accuracyMeter: WireDecimal;
  distanceMeter: WireDecimal;
  insideGeofence: boolean;
  deviceName: string;
  platform: string;
  browser: string;
  ipAddress: string;
  userAgent: string;
  fakeGpsDetected: boolean;
  createdAt: string;
}

export interface IAttendanceOverride {
  id: string;
  attendanceId: string;
  supervisorId: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
  createdAt: string;
}

export interface IAttendanceViolation {
  id: string;
  attendanceId: string;
  violationType: string;
  severity: string;
  description: string;
  resolved: boolean;
  resolvedAt: string;
  createdAt: string;
}

// ── File & Certificate ───────────────────────────────────────────────────────

export interface IFile {
  id: string;
  originalName: string;
  fileName: string;
  mimeType: string;
  extension: string;
  size: number | string;
  storageProvider: string;
  publicId: string;
  url: string;
  uploadedById: string;
  createdAt: string;
  deletedAt: string;
}

export interface ICertificate {
  id: string;
  internshipId: string;
  templateId: string;
  certificateNumber: string;
  fileId: string;
  generatedById: string;
  generatedAt: string;
  verificationToken: string;
  fileExpiresAt?: string | null;
  fileDeletedAt?: string | null;
  createdAt: string;
}

// ── Notification ─────────────────────────────────────────────────────────────

export interface INotificationType {
  id: string;
  code: string;
  name: string;
  createdAt: string;
}

export interface INotification {
  id: string;
  typeId: string;
  title: string;
  message: string;
  isBroadcast: boolean;
  senderId: string;
  createdAt: string;
}

export interface INotificationRead {
  notificationId: string;
  userId: string;
  readAt: string;
}

// ── Logging ──────────────────────────────────────────────────────────────────

export interface IAuditLog {
  id: string;
  userId: string;
  module: string;
  action: string;
  tableName: string;
  recordId: string;
  oldData: WireJson;
  newData: WireJson;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}

export interface IActivityLog {
  id: string;
  userId: string;
  activity: string;
  description: string;
  ipAddress: string;
  createdAt: string;
}
