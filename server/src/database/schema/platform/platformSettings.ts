import { pgTable, text, timestamp, uuid, jsonb, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const platformSettings = pgTable(
  'platform_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    module: text('module').default('system').notNull(),
    key: text('key').notNull(),
    value: jsonb('value').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgModuleKeyUniqueIdx: uniqueIndex('platform_settings_org_mod_key_unique_idx').on(
      table.organizationId,
      table.module,
      table.key
    ),
    orgIdx: index('platform_settings_org_idx').on(table.organizationId),
  })
);

export type PlatformSettingEntity = typeof platformSettings.$inferSelect;
export type NewPlatformSettingEntity = typeof platformSettings.$inferInsert;
