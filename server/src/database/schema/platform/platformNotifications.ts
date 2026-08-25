import { pgTable, text, timestamp, uuid, boolean, jsonb, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';

export const platformNotifications = pgTable(
  'platform_notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    recipientUserId: uuid('recipient_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    type: text('type').default('system').notNull(),
    channel: text('channel').default('in_app').notNull(),
    priority: text('priority').default('normal').notNull(),
    isRead: boolean('is_read').default(false).notNull(),
    readAt: timestamp('read_at'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    orgRecipientReadIdx: index('platform_notifications_org_user_read_idx').on(
      table.organizationId,
      table.recipientUserId,
      table.isRead
    ),
    orgIdx: index('platform_notifications_org_idx').on(table.organizationId),
  })
);

export type PlatformNotificationEntity = typeof platformNotifications.$inferSelect;
export type NewPlatformNotificationEntity = typeof platformNotifications.$inferInsert;
