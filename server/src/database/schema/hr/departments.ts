import { pgTable, text, timestamp, uuid, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const departments = pgTable(
  'departments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    code: text('code'),
    parentId: uuid('parent_id'),
    managerId: uuid('manager_id'),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('departments_org_id_idx').on(table.organizationId),
  })
);

export type DepartmentEntity = typeof departments.$inferSelect;
export type NewDepartmentEntity = typeof departments.$inferInsert;
