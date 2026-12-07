import { sql } from 'drizzle-orm';
import { pgTable, text, timestamp, uuid, jsonb, index, check } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';

export const globalAuditTargetTypeEnum = [
  'PLAN',
  'SUBSCRIPTION',
  'ENTITLEMENT',
  'ORGANIZATION',
] as const;
export type GlobalAuditTargetType = (typeof globalAuditTargetTypeEnum)[number];

export const platformGlobalAuditLogs = pgTable(
  'platform_global_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorEmailSnapshot: text('actor_email_snapshot'),
    actorPlatformRole: text('actor_platform_role').notNull(),
    action: text('action').notNull(),
    targetType: text('target_type', { enum: globalAuditTargetTypeEnum }).notNull(),
    targetId: text('target_id').notNull(),
    targetOrganizationId: uuid('target_organization_id').references(() => organizations.id, {
      onDelete: 'set null',
    }),
    reason: text('reason'),
    correlationId: text('correlation_id'),
    oldValues: jsonb('old_values').$type<Record<string, unknown> | null>(),
    newValues: jsonb('new_values').$type<Record<string, unknown> | null>(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    actorIdx: index('platform_global_audit_actor_idx').on(table.actorUserId),
    targetIdx: index('platform_global_audit_target_idx').on(table.targetType, table.targetId),
    targetOrgIdx: index('platform_global_audit_target_org_idx').on(table.targetOrganizationId),
    actionIdx: index('platform_global_audit_action_idx').on(table.action),
    createdAtIdx: index('platform_global_audit_created_at_idx').on(table.createdAt),
    targetTypeCheck: check(
      'platform_global_audit_target_type_check',
      sql`${table.targetType} IN ('PLAN', 'SUBSCRIPTION', 'ENTITLEMENT', 'ORGANIZATION')`
    ),
  })
);

export type PlatformGlobalAuditLogEntity = typeof platformGlobalAuditLogs.$inferSelect;
export type NewPlatformGlobalAuditLogEntity = typeof platformGlobalAuditLogs.$inferInsert;
