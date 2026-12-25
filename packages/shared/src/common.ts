/**
 * Kontrak dasar lintas-runtime (Browser, Bun/Node, Cloudflare Workers).
 * Zero runtime dependency — khusus tipe JSON wire, kode error, peran, & pagination.
 */

/** String ISO-8601 pada payload JSON HTTP (mis. "2026-12-25T07:30:00+07:00"). */
export type IsoDateString = string;

/** Status kurasi master data (Institusi & Skill). */
export type MasterDataStatusValue = 'VERIFIED' | 'PENDING' | 'REJECTED';

export const RoleCode = {
  HR_ADMIN: 'hr_admin',
  SUPERVISOR: 'supervisor',
  RECEPTIONIST: 'receptionist',
  INTERN: 'intern',
} as const;
export type RoleCode = (typeof RoleCode)[keyof typeof RoleCode];

/**
 * Katalog Error Code resmi SIMAD (API spec §32).
 * Dipakai pada field `code` di response error backend & penanganan terprogram frontend.
 */
export const ErrorCodes = {
  AUTH_001: 'AUTH_001', // Invalid Credential
  AUTH_002: 'AUTH_002', // Token Expired
  AUTH_003: 'AUTH_003', // Email Not Verified
  USER_001: 'USER_001', // User Not Found
  APP_001: 'APP_001', // Application Already Exists
  APP_002: 'APP_002', // Application Already Approved
  ATT_001: 'ATT_001', // Check In Window Closed
  ATT_002: 'ATT_002', // Outside Office Radius
  ATT_003: 'ATT_003', // Already Checked In
  ATT_004: 'ATT_004', // Already Checked Out
  CERT_001: 'CERT_001', // Certificate Not Available
  FILE_001: 'FILE_001', // Invalid File Type
  FILE_002: 'FILE_002', // File Too Large
  RATE_LIMIT_001: 'RATE_LIMIT_001', // Too Many Requests
  IDEM_001: 'IDEM_001', // Idempotency Key Conflict
  NON_WORKING_DAY: 'NON_WORKING_DAY',
  HOLIDAY: 'HOLIDAY',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  process_time?: string;
}

export interface ApiEnvelope<T = unknown, M = Record<string, unknown>> {
  status: number;
  title?: string;
  message: string;
  data?: T;
  meta?: M;
  code?: ErrorCode | string;
}

export interface ApiErrorPayload {
  status: number;
  title?: string;
  message: string;
  code?: ErrorCode | string;
  errors?: Array<{ field: string; message: string }> | null;
}
