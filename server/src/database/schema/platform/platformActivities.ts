import { pgTable, text, timestamp, uuid, jsonb, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';

export const platformActivities = pgTable(
  'platform_activities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    actorUserId: uuid('actor_user_id')
      .references(() => users.id, { onDelete: 'set null' }),
    module: text('module').default('system').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    activityType: text('activity_type').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    orgEntityIdx: index('platform_activities_org_entity_idx').on(
      table.organizationId,
      table.entityType,
      table.entityId
    ),
    orgIdx: index('platform_activities_org_idx').on(table.organizationId),
    createdAtIdx: index('platform_activities_created_at_idx').on(table.createdAt),
  })
);

export type PlatformActivityEntity = typeof platformActivities.$inferSelect;
export type NewPlatformActivityEntity = typeof platformActivities.$inferInsert;
