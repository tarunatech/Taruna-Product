import { and, count, desc, eq, gte, lte } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  platformGlobalAuditLogs,
  GlobalAuditTargetType,
  PlatformGlobalAuditLogEntity,
  PlatformRole,
} from '../../../database/schema';

export type GlobalAuditExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface GlobalAuditActorInput {
  userId: string;
  email?: string | null;
  platformRole: PlatformRole | string;
}

export interface RecordGlobalAuditInput {
  actor: GlobalAuditActorInput;
  action: string;
  targetType: GlobalAuditTargetType;
  targetId: string;
  targetOrganizationId?: string | null;
  reason?: string | null;
  correlationId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface GlobalAuditLogQuery {
  page?: number;
  limit?: number;
  targetType?: GlobalAuditTargetType;
  targetOrganizationId?: string;
  actorUserId?: string;
  action?: string;
  from?: Date;
  to?: Date;
}

export interface GlobalAuditLogItemDto {
  id: string;
  actorUserId: string | null;
  actorEmailSnapshot: string | null;
  actorPlatformRole: string;
  action: string;
  targetType: GlobalAuditTargetType;
  targetId: string;
  targetOrganizationId: string | null;
  reason: string | null;
  correlationId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export interface GlobalAuditPreviewItemDto {
  id: string;
  actorUserId: string | null;
  actorEmailSnapshot: string | null;
  action: string;
  targetType: GlobalAuditTargetType;
  targetOrganizationId: string | null;
  reason: string | null;
  createdAt: Date;
}

const SENSITIVE_AUDIT_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'jwt',
  'secret',
  'clientsecret',
  'secretkey',
  'apikey',
  'privatekey',
  'credential',
  'credentials',
  'authorization',
]);

function isSensitiveAuditKey(key: string): boolean {
  const normalized = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalized) {
    return false;
  }
  return (
    SENSITIVE_AUDIT_KEYS.has(normalized) ||
    normalized.includes('password') ||
    normalized.includes('secret') ||
    normalized.includes('apikey') ||
    normalized.includes('privatekey') ||
    normalized.includes('accesstoken') ||
    normalized.includes('refreshtoken') ||
    normalized.includes('credential')
  );
}

function sanitizeJsonValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveAuditKey(k)) {
        continue;
      }
      out[k] = sanitizeJsonValue(v);
    }
    return out;
  }
  return value;
}

function sanitizeAuditRecordPayload(
  payload: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!payload) {
    return null;
  }
  return sanitizeJsonValue(payload) as Record<string, unknown>;
}

function toAuditDto(row: PlatformGlobalAuditLogEntity): GlobalAuditLogItemDto {
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    actorEmailSnapshot: row.actorEmailSnapshot,
    actorPlatformRole: row.actorPlatformRole,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    targetOrganizationId: row.targetOrganizationId,
    reason: row.reason,
    correlationId: row.correlationId,
    oldValues: sanitizeAuditRecordPayload(row.oldValues),
    newValues: sanitizeAuditRecordPayload(row.newValues),
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    createdAt: row.createdAt,
  };
}

/**
 * Reusable global audit log service backed by `platform_global_audit_logs`.
 * Writes participate directly in the caller's transaction (`executor`) and propagate
 * errors without creating nested transactions or swallowing failures.
 */
export class GlobalAuditService {
  async record(
    executor: GlobalAuditExecutor,
    entry: RecordGlobalAuditInput
  ): Promise<GlobalAuditLogItemDto> {
    if (!entry.actor?.userId) {
      throw new Error('GlobalAuditService.record: actor.userId is required');
    }
    if (!entry.action || entry.action.trim() === '') {
      throw new Error('GlobalAuditService.record: action is required');
    }
    if (!entry.targetId || entry.targetId.trim() === '') {
      throw new Error('GlobalAuditService.record: targetId is required');
    }

    const [inserted] = await executor
      .insert(platformGlobalAuditLogs)
      .values({
        actorUserId: entry.actor.userId,
        actorEmailSnapshot: entry.actor.email ?? null,
        actorPlatformRole: entry.actor.platformRole,
        action: entry.action.trim(),
        targetType: entry.targetType,
        targetId: entry.targetId.trim(),
        targetOrganizationId: entry.targetOrganizationId ?? null,
        reason: entry.reason ?? null,
        correlationId: entry.correlationId ?? null,
        oldValues: sanitizeAuditRecordPayload(entry.oldValues),
        newValues: sanitizeAuditRecordPayload(entry.newValues),
        ipAddress: entry.ipAddress ?? null,
        userAgent: entry.userAgent ?? null,
      })
      .returning();

    return toAuditDto(inserted);
  }

  async list(query: GlobalAuditLogQuery = {}): Promise<{
    items: GlobalAuditLogItemDto[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (query.targetType) {
      conditions.push(eq(platformGlobalAuditLogs.targetType, query.targetType));
    }
    if (query.targetOrganizationId) {
      conditions.push(eq(platformGlobalAuditLogs.targetOrganizationId, query.targetOrganizationId));
    }
    if (query.actorUserId) {
      conditions.push(eq(platformGlobalAuditLogs.actorUserId, query.actorUserId));
    }
    if (query.action) {
      conditions.push(eq(platformGlobalAuditLogs.action, query.action.trim()));
    }
    if (query.from) {
      conditions.push(gte(platformGlobalAuditLogs.createdAt, query.from));
    }
    if (query.to) {
      conditions.push(lte(platformGlobalAuditLogs.createdAt, query.to));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countRow] = await db
      .select({ total: count() })
      .from(platformGlobalAuditLogs)
      .where(whereClause);

    const rows = await db
      .select()
      .from(platformGlobalAuditLogs)
      .where(whereClause)
      .orderBy(desc(platformGlobalAuditLogs.createdAt), desc(platformGlobalAuditLogs.id))
      .limit(limit)
      .offset(offset);

    const total = Number(countRow?.total || 0);
    return {
      items: rows.map(toAuditDto),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  /**
   * Minimal read-only preview feed for Platform Owner dashboard cards.
   * Projects only display fields and omits metadata/diff payloads (`oldValues`, `newValues`, `ipAddress`, `userAgent`, `correlationId`).
   */
  async listPreview(options: { limit?: number } = {}): Promise<GlobalAuditPreviewItemDto[]> {
    const rawLimit = Number(options.limit ?? 6);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(20, Math.max(1, Math.trunc(rawLimit)))
      : 6;

    const rows = await db
      .select({
        id: platformGlobalAuditLogs.id,
        actorUserId: platformGlobalAuditLogs.actorUserId,
        actorEmailSnapshot: platformGlobalAuditLogs.actorEmailSnapshot,
        action: platformGlobalAuditLogs.action,
        targetType: platformGlobalAuditLogs.targetType,
        targetOrganizationId: platformGlobalAuditLogs.targetOrganizationId,
        reason: platformGlobalAuditLogs.reason,
        createdAt: platformGlobalAuditLogs.createdAt,
      })
      .from(platformGlobalAuditLogs)
      .orderBy(desc(platformGlobalAuditLogs.createdAt), desc(platformGlobalAuditLogs.id))
      .limit(limit);

    return rows;
  }
}

export const globalAuditService = new GlobalAuditService();
