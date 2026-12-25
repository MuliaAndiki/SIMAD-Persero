/**
 * Kontrak bersama modul Audit Log (Backend & Frontend).
 * Source: docs/07-api-specification.md §27, docs/04-business-rules.md §26.
 */
import type { IAuditLog } from './models';

export interface AuditLogQuery {
  page?: number;
  limit?: number;
  module?: string | null;
  action?: string | null;
  userId?: string;
  startDate?: string;
  endDate?: string;
}

export interface AuditLogParams {
  auditId: string;
}

export interface AuditLogUserParams {
  userId: string;
}

export interface AuditLogUser {
  id: string;
  fullName: string;
  email: string;
}

/** Data satu audit log JSON wire (GET /audit-logs, GET /audit-logs/:auditId). */
export interface AuditLogResponse
  extends Omit<
    IAuditLog,
    'userId' | 'module' | 'action' | 'tableName' | 'recordId' | 'oldData' | 'newData' | 'createdAt'
  > {
  user: AuditLogUser | null;
  module: string;
  action: string;
  tableName: string;
  recordId: string;
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  createdAt: string;
}
