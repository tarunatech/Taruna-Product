import {
  pgTable,
  uuid,
  text,
  timestamp,
  doublePrecision,
  integer,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { suppliers } from './suppliers';
import { purchaseOrders } from './purchaseOrders';
import { users } from '../auth/users';

export const receiptStatusEnum = ['DRAFT', 'CONFIRMED', 'CANCELLED'] as const;
export type ReceiptStatus = (typeof receiptStatusEnum)[number];

// ─── Goods Receipt Notes (GRN) Header Table ───────────────────────────────────
export const receipts = pgTable(
  'receipts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    receiptNumber: text('receipt_number').notNull(),
    supplierId: uuid('supplier_id')
      .references(() => suppliers.id, { onDelete: 'restrict' })
      .notNull(),
    purchaseOrderId: uuid('purchase_order_id')
      .references(() => purchaseOrders.id, { onDelete: 'set null' }),
    status: text('status', { enum: receiptStatusEnum })
      .default('DRAFT')
      .notNull(),
    receiptDate: timestamp('receipt_date', { withTimezone: true }).defaultNow().notNull(),
    totalAmount: doublePrecision('total_amount').default(0).notNull(),
    currency: text('currency').default('USD').notNull(),
    notes: text('notes'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgReceiptNumUniqueIdx: uniqueIndex('receipts_org_receipt_num_idx').on(
      table.organizationId,
      table.receiptNumber
    ),
    orgSupplierIdx: index('receipts_org_supplier_idx').on(
      table.organizationId,
      table.supplierId
    ),
    orgOrderIdx: index('receipts_org_order_idx').on(
      table.organizationId,
      table.purchaseOrderId
    ),
    orgStatusIdx: index('receipts_org_status_idx').on(
      table.organizationId,
      table.status
    ),
    orgReceiptDateIdx: index('receipts_org_receipt_date_idx').on(
      table.organizationId,
      table.receiptDate
    ),
  })
);

// ─── Receipt Line Items Table ─────────────────────────────────────────────────
export const receiptItems = pgTable(
  'receipt_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    receiptId: uuid('receipt_id')
      .references(() => receipts.id, { onDelete: 'cascade' })
      .notNull(),
    itemDescription: text('item_description').notNull(),
    quantityOrdered: doublePrecision('quantity_ordered').default(0).notNull(),
    quantityReceived: doublePrecision('quantity_received').default(0).notNull(),
    unitPrice: doublePrecision('unit_price').default(0).notNull(),
    lineTotal: doublePrecision('line_total').default(0).notNull(),
    orderIndex: integer('order_index').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgReceiptIdx: index('receipt_items_org_receipt_idx').on(
      table.organizationId,
      table.receiptId
    ),
  })
);

export type ReceiptEntity = typeof receipts.$inferSelect;
export type NewReceiptEntity = typeof receipts.$inferInsert;
export type ReceiptItemEntity = typeof receiptItems.$inferSelect;
export type NewReceiptItemEntity = typeof receiptItems.$inferInsert;
