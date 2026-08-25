import { pgTable, text, timestamp, uuid, boolean, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const warehouses = pgTable(
  'inventory_warehouses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    address: text('address'),
    city: text('city'),
    state: text('state'),
    country: text('country'),
    postalCode: text('postal_code'),
    isDefault: boolean('is_default').default(false).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgWarehouseCodeIdx: uniqueIndex('warehouses_org_code_idx').on(table.organizationId, table.code),
    orgIdIdx: index('warehouses_org_id_idx').on(table.organizationId),
  })
);

export type WarehouseEntity = typeof warehouses.$inferSelect;
export type NewWarehouseEntity = typeof warehouses.$inferInsert;
