/**
 * Types modul Audit Log (Backend).
 * Query & `AuditLogUser` di-re-export dari `@simad/shared/audit-log`.
 */
import type { AuditLogUser } from '@simad/shared/audit-log';
import type { IAuditLog } from './models.types';

export type {
  AuditLogParams,
  AuditLogQuery,
  AuditLogUser,
  AuditLogUserParams,
} from '@simad/shared/audit-log';

/** Representasi audit log (BR-AUDIT-003). */
export type AuditLogResponse = {
  id: IAuditLog['id'];
  user: AuditLogUser | null;
  module: IAuditLog['module'];
  action: IAuditLog['action'];
  tableName: IAuditLog['tableName'];
  recordId: IAuditLog['recordId'];
  oldData: NonNullable<IAuditLog['oldData']> | null;
  newData: NonNullable<IAuditLog['newData']> | null;
  ipAddress: IAuditLog['ipAddress'];
  userAgent: IAuditLog['userAgent'];
  createdAt: IAuditLog['createdAt'];
};
