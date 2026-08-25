import { pgTable, text, timestamp, uuid, doublePrecision, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { warehouses } from './warehouses';
import { products } from './products';
import { users } from '../auth/users';

export const stockAdjustmentReasonEnum = [
  'DAMAGED',
  'EXPIRED',
  'COUNT_DISCREPANCY',
  'WRITE_OFF',
  'OTHER',
] as const;
export type StockAdjustmentReason = (typeof stockAdjustmentReasonEnum)[number];

export const stockAdjustmentStatusEnum = ['DRAFT', 'APPLIED', 'CANCELLED'] as const;
export type StockAdjustmentStatus = (typeof stockAdjustmentStatusEnum)[number];

export const stockAdjustments = pgTable(
  'inventory_stock_adjustments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    adjustmentNumber: text('adjustment_number').notNull(),
    warehouseId: uuid('warehouse_id')
      .references(() => warehouses.id, { onDelete: 'restrict' })
      .notNull(),
    status: text('status', { enum: stockAdjustmentStatusEnum }).default('DRAFT').notNull(),
    reason: text('reason', { enum: stockAdjustmentReasonEnum }).default('COUNT_DISCREPANCY').notNull(),
    adjustmentDate: timestamp('adjustment_date', { withTimezone: true }).defaultNow().notNull(),
    notes: text('notes'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgAdjustmentNumIdx: uniqueIndex('stock_adjustments_org_num_idx').on(table.organizationId, table.adjustmentNumber),
    orgWarehouseIdx: index('stock_adjustments_org_wh_idx').on(table.organizationId, table.warehouseId),
    orgStatusIdx: index('stock_adjustments_org_status_idx').on(table.organizationId, table.status),
  })
);

export const stockAdjustmentItems = pgTable(
  'inventory_stock_adjustment_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    adjustmentId: uuid('adjustment_id')
      .references(() => stockAdjustments.id, { onDelete: 'cascade' })
      .notNull(),
    productId: uuid('product_id')
      .references(() => products.id, { onDelete: 'restrict' })
      .notNull(),
    quantityBefore: doublePrecision('quantity_before').notNull(),
    quantityAdjusted: doublePrecision('quantity_adjusted').notNull(), // positive (addition) or negative (deduction)
    quantityAfter: doublePrecision('quantity_after').notNull(),
    orderIndex: integer('order_index').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgAdjustmentIdx: index('stock_adjustment_items_org_adj_idx').on(table.organizationId, table.adjustmentId),
  })
);

export type StockAdjustmentEntity = typeof stockAdjustments.$inferSelect;
export type NewStockAdjustmentEntity = typeof stockAdjustments.$inferInsert;
export type StockAdjustmentItemEntity = typeof stockAdjustmentItems.$inferSelect;
export type NewStockAdjustmentItemEntity = typeof stockAdjustmentItems.$inferInsert;
