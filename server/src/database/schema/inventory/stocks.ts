import { pgTable, timestamp, uuid, doublePrecision, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { products } from './products';
import { warehouses } from './warehouses';

export const stocks = pgTable(
  'inventory_stocks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    productId: uuid('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    warehouseId: uuid('warehouse_id')
      .references(() => warehouses.id, { onDelete: 'cascade' })
      .notNull(),
    quantityOnHand: doublePrecision('quantity_on_hand').default(0).notNull(),
    quantityReserved: doublePrecision('quantity_reserved').default(0).notNull(),
    quantityAvailable: doublePrecision('quantity_available').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgProductWarehouseIdx: uniqueIndex('stocks_org_prod_wh_idx').on(
      table.organizationId,
      table.productId,
      table.warehouseId
    ),
    orgProductIdx: index('stocks_org_product_idx').on(table.organizationId, table.productId),
    orgWarehouseIdx: index('stocks_org_warehouse_idx').on(table.organizationId, table.warehouseId),
  })
);

export type StockEntity = typeof stocks.$inferSelect;
export type NewStockEntity = typeof stocks.$inferInsert;
