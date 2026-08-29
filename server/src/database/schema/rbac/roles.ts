
import { pgTable, text, timestamp, uuid, boolean, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    isSystem: boolean('is_system').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('roles_org_id_idx').on(table.organizationId),
    orgSlugUniqueIdx: uniqueIndex('roles_org_slug_unique_idx').on(table.organizationId, table.slug),
  })
);

export type RoleEntity = typeof roles.$inferSelect;
export type NewRoleEntity = typeof roles.$inferInsert;
