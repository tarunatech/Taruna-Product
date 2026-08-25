import { pgTable, text, timestamp, uuid, doublePrecision, varchar, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { categories } from './categories';

export const productStatusEnum = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;
export type ProductStatus = (typeof productStatusEnum)[number];

export const products = pgTable(
  'inventory_products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    unitOfMeasure: text('unit_of_measure').default('PCS').notNull(), // PCS, KG, LTR, BOX, etc.
    costPrice: doublePrecision('cost_price').default(0).notNull(),
    sellingPrice: doublePrecision('selling_price').default(0).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    taxRate: doublePrecision('tax_rate').default(0).notNull(),
    reorderLevel: doublePrecision('reorder_level').default(0).notNull(),
    status: text('status', { enum: productStatusEnum }).default('ACTIVE').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgSkuIdx: uniqueIndex('products_org_sku_idx').on(table.organizationId, table.sku),
    orgCategoryIdx: index('products_org_category_idx').on(table.organizationId, table.categoryId),
    orgStatusIdx: index('products_org_status_idx').on(table.organizationId, table.status),
  })
);

export type ProductEntity = typeof products.$inferSelect;
export type NewProductEntity = typeof products.$inferInsert;
