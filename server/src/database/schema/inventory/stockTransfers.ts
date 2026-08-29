import { pgTable, text, timestamp, uuid, doublePrecision, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { warehouses } from './warehouses';
import { products } from './products';
import { users } from '../auth/users';

export const stockTransferStatusEnum = ['DRAFT', 'PENDING', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'] as const;
export type StockTransferStatus = (typeof stockTransferStatusEnum)[number];

export const stockTransfers = pgTable(
  'inventory_stock_transfers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    transferNumber: text('transfer_number').notNull(),
    sourceWarehouseId: uuid('source_warehouse_id')
      .references(() => warehouses.id, { onDelete: 'restrict' })
      .notNull(),
    destinationWarehouseId: uuid('destination_warehouse_id')
      .references(() => warehouses.id, { onDelete: 'restrict' })
      .notNull(),
    status: text('status', { enum: stockTransferStatusEnum }).default('DRAFT').notNull(),
    transferDate: timestamp('transfer_date', { withTimezone: true }).defaultNow().notNull(),
    receivedDate: timestamp('received_date', { withTimezone: true }),
    notes: text('notes'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgTransferNumIdx: uniqueIndex('stock_transfers_org_num_idx').on(table.organizationId, table.transferNumber),
    orgSourceWhIdx: index('stock_transfers_org_source_wh_idx').on(table.organizationId, table.sourceWarehouseId),
    orgDestWhIdx: index('stock_transfers_org_dest_wh_idx').on(table.organizationId, table.destinationWarehouseId),
    orgStatusIdx: index('stock_transfers_org_status_idx').on(table.organizationId, table.status),
  })
);

export const stockTransferItems = pgTable(
  'inventory_stock_transfer_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    transferId: uuid('transfer_id')
      .references(() => stockTransfers.id, { onDelete: 'cascade' })
      .notNull(),
    productId: uuid('product_id')
      .references(() => products.id, { onDelete: 'restrict' })
      .notNull(),
    quantity: doublePrecision('quantity').notNull(),
    orderIndex: integer('order_index').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgTransferIdx: index('stock_transfer_items_org_transfer_idx').on(table.organizationId, table.transferId),
  })
);

export type StockTransferEntity = typeof stockTransfers.$inferSelect;
export type NewStockTransferEntity = typeof stockTransfers.$inferInsert;
export type StockTransferItemEntity = typeof stockTransferItems.$inferSelect;
export type NewStockTransferItemEntity = typeof stockTransferItems.$inferInsert;
