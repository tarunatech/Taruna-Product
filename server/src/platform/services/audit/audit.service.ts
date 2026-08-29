import { eq, and, desc, sql, count } from 'drizzle-orm';
import { db } from '../../../database/db';
import { platformAuditLogs } from '../../../database/schema/platform/platformAuditLogs';
import {
  IAuditService,
  AuditLogInput,
  AuditLogRecord,
  AuditQueryOptions,
} from '../contracts/audit.types';
import { logger } from '../../../common/utils/logger';

export class AuditService implements IAuditService {
  constructor(private database = db) {}

  async log(entry: AuditLogInput): Promise<AuditLogRecord> {
    if (!entry.organizationId) {
      throw new Error('AuditLog: organizationId is required.');
    }

    const [saved] = await this.database
      .insert(platformAuditLogs)
      .values({
        organizationId: entry.organizationId,
        actorUserId: entry.actorUserId ?? null,
        action: entry.action,
        module: entry.module || 'system',
        entityType: entry.entityType,
        entityId: entry.entityId,
        correlationId: entry.correlationId ?? null,
        oldValues: entry.oldValues ?? null,
        newValues: entry.newValues ?? null,
        ipAddress: entry.ipAddress ?? null,
        userAgent: entry.userAgent ?? null,
      })
      .returning();

    logger.debug(`[AuditService] Logged action "${entry.action}" for ${entry.entityType}:${entry.entityId}`, {
      organizationId: entry.organizationId,
      actorUserId: entry.actorUserId,
    });

    return {
      id: saved.id,
      organizationId: saved.organizationId,
      actorUserId: saved.actorUserId,
      action: saved.action,
      module: saved.module,
      entityType: saved.entityType,
      entityId: saved.entityId,
      correlationId: saved.correlationId,
      oldValues: saved.oldValues as Record<string, unknown> | null,
      newValues: saved.newValues as Record<string, unknown> | null,
      ipAddress: saved.ipAddress,
      userAgent: saved.userAgent,
      createdAt: saved.createdAt,
    };
  }

  async list(
    organizationId: string,
    options?: AuditQueryOptions
  ): Promise<{ items: AuditLogRecord[]; total: number }> {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [eq(platformAuditLogs.organizationId, organizationId)];

    if (options?.module) {
      conditions.push(eq(platformAuditLogs.module, options.module));
    }
    if (options?.entityType) {
      conditions.push(eq(platformAuditLogs.entityType, options.entityType));
    }
    if (options?.entityId) {
      conditions.push(eq(platformAuditLogs.entityId, options.entityId));
    }
    if (options?.actorUserId) {
      conditions.push(eq(platformAuditLogs.actorUserId, options.actorUserId));
    }
    if (options?.action) {
      conditions.push(eq(platformAuditLogs.action, options.action));
    }

    const whereClause = and(...conditions);

    const [countResult] = await this.database
      .select({ total: count() })
      .from(platformAuditLogs)
      .where(whereClause);

    const rows = await this.database
      .select()
      .from(platformAuditLogs)
      .where(whereClause)
      .orderBy(desc(platformAuditLogs.createdAt))
      .limit(limit)
      .offset(offset);

    const items: AuditLogRecord[] = rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      actorUserId: r.actorUserId,
      action: r.action,
      module: r.module,
      entityType: r.entityType,
      entityId: r.entityId,
      correlationId: r.correlationId,
      oldValues: r.oldValues as Record<string, unknown> | null,
      newValues: r.newValues as Record<string, unknown> | null,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      createdAt: r.createdAt,
    }));

    return {
      items,
      total: Number(countResult?.total || 0),
    };
  }

  async getEntityHistory(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<AuditLogRecord[]> {
    const rows = await this.database
      .select()
      .from(platformAuditLogs)
      .where(
        and(
          eq(platformAuditLogs.organizationId, organizationId),
          eq(platformAuditLogs.entityType, entityType),
          eq(platformAuditLogs.entityId, entityId)
        )
      )
      .orderBy(desc(platformAuditLogs.createdAt));

    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      actorUserId: r.actorUserId,
      action: r.action,
      module: r.module,
      entityType: r.entityType,
      entityId: r.entityId,
      correlationId: r.correlationId,
      oldValues: r.oldValues as Record<string, unknown> | null,
      newValues: r.newValues as Record<string, unknown> | null,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      createdAt: r.createdAt,
    }));
  }
}

export const platformAuditService = new AuditService();
