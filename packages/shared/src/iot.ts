/**
 * Sumber kebenaran tunggal (Single Source of Truth) untuk modul IoT RFID Smart Card
 * pada Backend (ElysiaJS), Frontend (Next.js), dan dokumentasi kontrak ESP32-S3.
 * Selaras dengan Proposal Bab III (Gambar 3.8, Gambar 3.9, Tabel 3.4–3.8)
 * dan Notulen Revisi Sempro.
 */
import type { IsoDateString } from './common';

// ── Domain Enums / Vocabulary ────────────────────────────────────────────────

export const IotProvisioningStatus = {
  PENDING: 'PENDING',
  CLAIMED: 'CLAIMED',
  ACTIVE: 'ACTIVE',
  REVOKED: 'REVOKED',
} as const;
export type IotProvisioningStatus =
  (typeof IotProvisioningStatus)[keyof typeof IotProvisioningStatus];

export const IotDeviceMode = {
  ATTENDANCE: 'ATTENDANCE',
  ENROLLMENT: 'ENROLLMENT',
} as const;
export type IotDeviceMode = (typeof IotDeviceMode)[keyof typeof IotDeviceMode];

export const RfidCardStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  LOST: 'LOST',
  REVOKED: 'REVOKED',
} as const;
export type RfidCardStatus = (typeof RfidCardStatus)[keyof typeof RfidCardStatus];

export const IotAttendanceAction = {
  CHECK_IN: 'CHECK_IN',
  CHECK_OUT: 'CHECK_OUT',
  ENROLL_SCAN: 'ENROLL_SCAN',
  REJECTED: 'REJECTED',
} as const;
export type IotAttendanceAction = (typeof IotAttendanceAction)[keyof typeof IotAttendanceAction];

export const IotAttendanceResult = {
  SUCCESS: 'SUCCESS',
  REJECTED: 'REJECTED',
  ERROR: 'ERROR',
} as const;
export type IotAttendanceResult = (typeof IotAttendanceResult)[keyof typeof IotAttendanceResult];

/**
 * Kode alasan terstruktur untuk audit log IoT (Tabel 3.6–3.8) sekaligus
 * penentuan teks OLED 128×64 dan nomor track audio DFPlayer Mini.
 */
export const IotReasonCode = {
  // Sukses
  OK_CHECK_IN: 'OK_CHECK_IN',
  OK_CHECK_IN_LATE: 'OK_CHECK_IN_LATE',
  OK_CHECK_OUT: 'OK_CHECK_OUT',
  OK_ENROLL_SCAN: 'OK_ENROLL_SCAN',

  // Autentikasi & status perangkat (Tabel 3.7 keamanan)
  MISSING_API_KEY: 'MISSING_API_KEY',
  INVALID_API_KEY: 'INVALID_API_KEY',
  DEVICE_NOT_FOUND: 'DEVICE_NOT_FOUND',
  DEVICE_INACTIVE: 'DEVICE_INACTIVE',
  DEVICE_NOT_CLAIMED: 'DEVICE_NOT_CLAIMED',

  // Validasi kartu & peserta (Tabel 3.6)
  INVALID_UID: 'INVALID_UID',
  CARD_NOT_REGISTERED: 'CARD_NOT_REGISTERED',
  CARD_INACTIVE: 'CARD_INACTIVE',
  CARD_UNASSIGNED: 'CARD_UNASSIGNED',
  NO_ACTIVE_INTERNSHIP: 'NO_ACTIVE_INTERNSHIP',
  ONBOARDING_INCOMPLETE: 'ONBOARDING_INCOMPLETE',
  OFFICE_MISMATCH: 'OFFICE_MISMATCH',

  // Jadwal & tap ganda / cooldown (Catatan Pak Imam)
  NON_WORKING_DAY: 'NON_WORKING_DAY',
  OUTSIDE_CHECK_IN_WINDOW: 'OUTSIDE_CHECK_IN_WINDOW',
  OUTSIDE_CHECK_OUT_WINDOW: 'OUTSIDE_CHECK_OUT_WINDOW',
  DUPLICATE_COOLDOWN: 'DUPLICATE_COOLDOWN',
  ALREADY_CHECKED_IN: 'ALREADY_CHECKED_IN',
  ALREADY_COMPLETED_TODAY: 'ALREADY_COMPLETED_TODAY',
} as const;
export type IotReasonCode = (typeof IotReasonCode)[keyof typeof IotReasonCode];

/** Nomor file audio pada microSD DFPlayer Mini (`/mp3/0001.mp3` s/d `/mp3/0006.mp3`). */
export const IotAudioTrack = {
  CHECK_IN_SUCCESS: 1,
  CHECK_IN_LATE: 2,
  CHECK_OUT_SUCCESS: 3,
  CARD_UNREGISTERED: 4,
  DUPLICATE_OR_ALREADY_DONE: 5,
  REJECTED_GENERAL: 6,
} as const;
export type IotAudioTrack = (typeof IotAudioTrack)[keyof typeof IotAudioTrack];

export interface IotDeviceFeedback {
  oledLine1: string;
  oledLine2: string;
  audioTrack: IotAudioTrack;
}

// ── Request Body / Params / Query DTOs ───────────────────────────────────────

export interface IotProvisionPollBody {
  chipId: string;
  firmwareVersion?: string;
  ipAddress?: string;
}

export interface IotHeartbeatBody {
  firmwareVersion?: string;
  ipAddress?: string;
  wifiRssi?: number;
}

export interface IotAttendanceTapBody {
  uid: string;
  deviceCode?: string;
  /** Diabaikan oleh backend (Server-Authoritative Timestamp — Catatan Revisi Sempro). */
  timestamp?: string | number;
}

export interface CreateIotDeviceBody {
  name: string;
  officeLocationId: string;
  deviceCode?: string;
  mode?: IotDeviceMode;
  isActive?: boolean;
  firmwareVersion?: string;
}

export interface ClaimIotDeviceBody {
  claimCode: string;
  name: string;
  officeLocationId: string;
  deviceCode?: string;
}

export interface UpdateIotDeviceBody {
  name?: string;
  officeLocationId?: string;
  isActive?: boolean;
  mode?: IotDeviceMode;
  firmwareVersion?: string;
}

export interface ToggleIotDeviceModeBody {
  mode: IotDeviceMode;
}

export interface IotDeviceParams {
  deviceId: string;
}

export interface IotDeviceQuery {
  page?: number;
  limit?: number;
  officeLocationId?: string;
  provisioningStatus?: string;
  isActive?: boolean;
  mode?: string;
  search?: string;
}

export interface CreateRfidCardBody {
  uid: string;
  internProfileId?: string | null;
  label?: string;
  replaceExisting?: boolean;
}

export interface UpdateRfidCardBody {
  internProfileId?: string | null;
  label?: string | null;
  status?: RfidCardStatus;
  replaceExisting?: boolean;
}

export interface RevokeRfidCardBody {
  status?: 'REVOKED' | 'LOST';
  reason?: string;
}

export interface RfidCardParams {
  cardId: string;
}

export interface RfidCardQuery {
  page?: number;
  limit?: number;
  status?: string;
  internProfileId?: string;
  officeLocationId?: string;
  search?: string;
}

export interface IotAttendanceLogQuery {
  page?: number;
  limit?: number;
  deviceId?: string;
  rfidCardId?: string;
  internshipId?: string;
  officeLocationId?: string;
  action?: string;
  result?: string;
  reasonCode?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

// ── Wire Response Contracts (JSON HTTP untuk Frontend & ESP32-S3) ────────────

export interface IotOfficeRef {
  id: string;
  name: string | null;
}

export interface IotUserRef {
  id: string;
  fullName: string;
  email?: string;
}

export interface IotDeviceDto {
  id: string;
  deviceCode: string | null;
  chipId: string | null;
  claimCode: string | null;
  provisioningStatus: IotProvisioningStatus;
  mode: IotDeviceMode;
  name: string;
  officeLocationId: string | null;
  officeLocation: IotOfficeRef | null;
  apiKeyPrefix: string | null;
  isActive: boolean;
  isOnline: boolean;
  firmwareVersion: string | null;
  ipAddress: string | null;
  lastSeenAt: IsoDateString | null;
  registeredById: string | null;
  registeredBy: IotUserRef | null;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface IotDeviceDetailDto extends IotDeviceDto {
  recentLogs: IotAttendanceLogDto[];
}

export interface IotDeviceCreateResponse {
  device: IotDeviceDto;
  /** Ditampilkan satu kali saat pembuatan manual; tidak tersimpan dalam plaintext. */
  apiKey: string;
}

export interface IotDeviceClaimResponse {
  device: IotDeviceDto;
  pendingApiKeyExpiresAt: IsoDateString;
  message: string;
}

export interface IotDeviceRotateKeyResponse {
  device: IotDeviceDto;
  /** Ditampilkan satu kali saat rotasi X-API-Key. */
  apiKey: string;
}

export interface IotLatestScanResponse {
  deviceId: string;
  deviceCode: string | null;
  mode: IotDeviceMode;
  windowSeconds: number;
  scan: {
    logId: string;
    uid: string;
    scannedAt: IsoDateString;
    alreadyRegistered: boolean;
    existingCard: {
      id: string;
      uid: string;
      status: RfidCardStatus;
      label: string | null;
      internProfileId: string | null;
      internName: string | null;
    } | null;
  } | null;
}

export interface RfidCardInternRef {
  internProfileId: string;
  studentNumber: string;
  userId: string | null;
  fullName: string | null;
  email: string | null;
  activeInternship: {
    id: string;
    status: string | null;
    officeLocationId: string | null;
    officeLocation: IotOfficeRef | null;
    department: { id: string; name: string | null } | null;
  } | null;
}

export interface RfidCardDto {
  id: string;
  uid: string;
  internProfileId: string | null;
  label: string | null;
  status: RfidCardStatus;
  issuedAt: IsoDateString | null;
  revokedAt: IsoDateString | null;
  revokeReason: string | null;
  issuedBy: IotUserRef | null;
  revokedBy: IotUserRef | null;
  intern: RfidCardInternRef | null;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface IotAttendanceLogDto {
  id: string;
  deviceId: string | null;
  deviceCodeRaw: string | null;
  rfidCardId: string | null;
  internshipId: string | null;
  attendanceId: string | null;
  scannedUid: string | null;
  action: IotAttendanceAction;
  result: IotAttendanceResult;
  reasonCode: IotReasonCode | null;
  httpStatus: number | null;
  responseTimeMs: number | null;
  ipAddress: string | null;
  message: string | null;
  createdAt: IsoDateString;
  device?: {
    id: string;
    deviceCode: string | null;
    name: string;
    officeLocation: IotOfficeRef | null;
  } | null;
  rfidCard?: {
    id: string;
    uid: string;
    label: string | null;
    status: RfidCardStatus;
  } | null;
  internship?: {
    id: string;
    internProfile?: {
      id: string;
      studentNumber: string;
      user: { id: string; fullName: string } | null;
    } | null;
    officeLocation: IotOfficeRef | null;
  } | null;
}

/** Metrik keandalan untuk evaluasi Tabel 3.8 (PK-01 s/d PK-03). */
export interface IotReliabilitySummary {
  total: number;
  successCount: number;
  rejectedCount: number;
  errorCount: number;
  successRatePct: number;
  avgResponseTimeMs: number;
}

export interface IotTapResponse {
  status: number;
  success: boolean;
  action: IotAttendanceAction;
  result: IotAttendanceResult;
  reasonCode: IotReasonCode;
  message: string;
  serverTimeWib: IsoDateString;
  responseTimeMs: number;
  intern?: {
    internProfileId: string;
    fullName: string;
    studentNumber: string | null;
    officeName: string | null;
    departmentName: string | null;
  };
  attendance?: {
    id: string;
    attendanceDate: IsoDateString;
    checkInAt: IsoDateString | null;
    checkOutAt: IsoDateString | null;
    checkInStatus: string | null;
    checkOutStatus: string | null;
    checkInMethod: string | null;
    checkOutMethod: string | null;
    attendanceStatus: string | null;
    totalWorkMinutes: number | null;
  };
  enrollment?: {
    uid: string;
    alreadyRegistered: boolean;
    existingCardId: string | null;
    internName: string | null;
  };
  feedback: IotDeviceFeedback;
}
