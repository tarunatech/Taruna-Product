import { pgTable, text, timestamp, uuid, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const categories = pgTable(
  'inventory_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    code: text('code').notNull(),
    description: text('description'),
    parentId: uuid('parent_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgCategoryCodeIdx: uniqueIndex('categories_org_code_idx').on(table.organizationId, table.code),
    orgIdIdx: index('categories_org_id_idx').on(table.organizationId),
  })
);

export type CategoryEntity = typeof categories.$inferSelect;
export type NewCategoryEntity = typeof categories.$inferInsert;
