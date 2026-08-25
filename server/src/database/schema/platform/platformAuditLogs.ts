import { pgTable, text, timestamp, uuid, jsonb, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';

export const platformAuditLogs = pgTable(
  'platform_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    actorUserId: uuid('actor_user_id')
      .references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    module: text('module').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    correlationId: text('correlation_id'),
    oldValues: jsonb('old_values'),
    newValues: jsonb('new_values'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdx: index('platform_audit_org_idx').on(table.organizationId),
    orgEntityIdx: index('platform_audit_org_entity_idx').on(
      table.organizationId,
      table.entityType,
      table.entityId
    ),
    orgActionIdx: index('platform_audit_org_action_idx').on(
      table.organizationId,
      table.action
    ),
    createdAtIdx: index('platform_audit_created_at_idx').on(table.createdAt),
  })
);

export type PlatformAuditLogEntity = typeof platformAuditLogs.$inferSelect;
export type NewPlatformAuditLogEntity = typeof platformAuditLogs.$inferInsert;
