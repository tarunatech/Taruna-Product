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
import { purchaseRequests } from './purchaseRequests';
import { users } from '../auth/users';

export const purchaseOrderStatusEnum = [
  'DRAFT',
  'SENT',
  'ACKNOWLEDGED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CANCELLED',
] as const;

export type PurchaseOrderStatus = (typeof purchaseOrderStatusEnum)[number];

// ─── Purchase Orders Header Table ────────────────────────────────────────────
export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    orderNumber: text('order_number').notNull(),
    supplierId: uuid('supplier_id')
      .references(() => suppliers.id, { onDelete: 'restrict' })
      .notNull(),
    purchaseRequestId: uuid('purchase_request_id')
      .references(() => purchaseRequests.id, { onDelete: 'set null' }),
    status: text('status', { enum: purchaseOrderStatusEnum })
      .default('DRAFT')
      .notNull(),
    orderDate: timestamp('order_date', { withTimezone: true }).defaultNow().notNull(),
    expectedDelivery: timestamp('expected_delivery', { withTimezone: true }),
    deliveryAddress: text('delivery_address'),
    subtotal: doublePrecision('subtotal').default(0).notNull(),
    taxAmount: doublePrecision('tax_amount').default(0).notNull(),
    discountAmount: doublePrecision('discount_amount').default(0).notNull(),
    totalAmount: doublePrecision('total_amount').default(0).notNull(),
    currency: text('currency').default('USD').notNull(),
    notes: text('notes'),
    terms: text('terms'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgOrderNumUniqueIdx: uniqueIndex('purchase_orders_org_order_num_idx').on(
      table.organizationId,
      table.orderNumber
    ),
    orgSupplierIdx: index('purchase_orders_org_supplier_idx').on(
      table.organizationId,
      table.supplierId
    ),
    orgRequestIdx: index('purchase_orders_org_request_idx').on(
      table.organizationId,
      table.purchaseRequestId
    ),
    orgStatusIdx: index('purchase_orders_org_status_idx').on(
      table.organizationId,
      table.status
    ),
    orgOrderDateIdx: index('purchase_orders_org_order_date_idx').on(
      table.organizationId,
      table.orderDate
    ),
  })
);

// ─── Purchase Order Line Items Table ─────────────────────────────────────────
export const purchaseOrderItems = pgTable(
  'purchase_order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    purchaseOrderId: uuid('purchase_order_id')
      .references(() => purchaseOrders.id, { onDelete: 'cascade' })
      .notNull(),
    itemDescription: text('item_description').notNull(),
    quantity: doublePrecision('quantity').default(1).notNull(),
    unitPrice: doublePrecision('unit_price').default(0).notNull(),
    taxRate: doublePrecision('tax_rate').default(0).notNull(),
    discount: doublePrecision('discount').default(0).notNull(),
    lineTotal: doublePrecision('line_total').default(0).notNull(),
    orderIndex: integer('order_index').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgOrderIdx: index('purchase_order_items_org_order_idx').on(
      table.organizationId,
      table.purchaseOrderId
    ),
  })
);

export type PurchaseOrderEntity = typeof purchaseOrders.$inferSelect;
export type NewPurchaseOrderEntity = typeof purchaseOrders.$inferInsert;
export type PurchaseOrderItemEntity = typeof purchaseOrderItems.$inferSelect;
export type NewPurchaseOrderItemEntity = typeof purchaseOrderItems.$inferInsert;
