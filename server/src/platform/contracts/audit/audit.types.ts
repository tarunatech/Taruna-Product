/**
 * TarunaERP Audit Logging Contracts
 */

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'APPROVE'
  | 'REJECT'
  | 'CANCEL'
  | 'POST'
  | 'LOGIN'
  | 'LOGOUT'
  | 'EXPORT'
  | 'IMPORT'
  | 'PERMISSION_CHANGE';

export interface AuditLogEntry {
  id?: string;
  organizationId: string;
  actorId?: string;
  action: AuditAction;
  module: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string;
  userAgent?: string;
  createdAt?: Date | string;
}

export interface IAuditService {
  log(entry: AuditLogEntry): Promise<void>;
  getEntityHistory(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<AuditLogEntry[]>;
}
