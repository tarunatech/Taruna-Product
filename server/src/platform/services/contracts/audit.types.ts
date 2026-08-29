/**
 * Platform Audit Logging Contracts
 */

import { AuditAction } from '../../contracts/audit/audit.types';

export interface AuditLogInput {
  organizationId: string;
  actorUserId?: string | null;
  action: AuditAction | string;
  module: string;
  entityType: string;
  entityId: string;
  correlationId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuditLogRecord extends AuditLogInput {
  id: string;
  createdAt: Date | string;
}

export interface AuditQueryOptions {
  module?: string;
  entityType?: string;
  entityId?: string;
  actorUserId?: string;
  action?: string;
  page?: number;
  limit?: number;
}

export interface IAuditService {
  log(entry: AuditLogInput): Promise<AuditLogRecord>;
  list(
    organizationId: string,
    options?: AuditQueryOptions
  ): Promise<{ items: AuditLogRecord[]; total: number }>;
  getEntityHistory(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<AuditLogRecord[]>;
}
