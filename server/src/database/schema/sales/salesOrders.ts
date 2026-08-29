import { pgTable, uuid, text, timestamp, varchar, doublePrecision, integer, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { customers } from './customers';
import { quotations } from './quotations';
import { users } from '../auth/users';

export const salesOrderStatusEnum = [
  'DRAFT',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;

export type SalesOrderStatus = (typeof salesOrderStatusEnum)[number];

// ─── Sales Orders Header Table ──────────────────────────────────────────────
export const salesOrders = pgTable(
  'sales_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    orderNumber: text('order_number').notNull(),
    customerId: uuid('customer_id')
      .references(() => customers.id, { onDelete: 'restrict' })
      .notNull(),
    quotationId: uuid('quotation_id')
      .references(() => quotations.id, { onDelete: 'set null' }),
    status: text('status', { enum: salesOrderStatusEnum })
      .default('DRAFT')
      .notNull(),
    orderDate: timestamp('order_date', { withTimezone: true }).defaultNow().notNull(),
    deliveryDate: timestamp('delivery_date', { withTimezone: true }),
    subtotal: doublePrecision('subtotal').default(0).notNull(),
    taxAmount: doublePrecision('tax_amount').default(0).notNull(),
    discountAmount: doublePrecision('discount_amount').default(0).notNull(),
    totalAmount: doublePrecision('total_amount').default(0).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    shippingAddress: text('shipping_address'),
    billingAddress: text('billing_address'),
    notes: text('notes'),
    terms: text('terms'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgOrderNumIdx: uniqueIndex('sales_orders_org_order_num_idx').on(table.organizationId, table.orderNumber),
    orgCustomerIdx: index('sales_orders_org_customer_idx').on(table.organizationId, table.customerId),
    orgQuotationIdx: index('sales_orders_org_quotation_idx').on(table.organizationId, table.quotationId),
    orgStatusIdx: index('sales_orders_org_status_idx').on(table.organizationId, table.status),
    orgOrderDateIdx: index('sales_orders_org_order_date_idx').on(table.organizationId, table.orderDate),
  })
);

// ─── Sales Order Line Items Table ───────────────────────────────────────────
export const salesOrderItems = pgTable(
  'sales_order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    salesOrderId: uuid('sales_order_id')
      .references(() => salesOrders.id, { onDelete: 'cascade' })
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
    orgOrderIdx: index('sales_order_items_org_order_idx').on(table.organizationId, table.salesOrderId),
  })
);

export type SalesOrderEntity = typeof salesOrders.$inferSelect;
export type NewSalesOrderEntity = typeof salesOrders.$inferInsert;
export type SalesOrderItemEntity = typeof salesOrderItems.$inferSelect;
export type NewSalesOrderItemEntity = typeof salesOrderItems.$inferInsert;
