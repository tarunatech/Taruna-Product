import {
  pgTable,
  uuid,
  text,
  timestamp,
  varchar,
  doublePrecision,
  integer,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { customers } from './customers';
import { salesOrders } from './salesOrders';
import { users } from '../auth/users';

export const invoiceStatusEnum = [
  'DRAFT',
  'SENT',
  'PAID',
  'OVERDUE',
  'CANCELLED',
] as const;

export type InvoiceStatus = (typeof invoiceStatusEnum)[number];

// ─── Invoices Header Table ───────────────────────────────────────────────────
export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    invoiceNumber: text('invoice_number').notNull(),
    customerId: uuid('customer_id')
      .references(() => customers.id, { onDelete: 'restrict' })
      .notNull(),
    salesOrderId: uuid('sales_order_id')
      .references(() => salesOrders.id, { onDelete: 'set null' }),
    status: text('status', { enum: invoiceStatusEnum })
      .default('DRAFT')
      .notNull(),
    issueDate: timestamp('issue_date', { withTimezone: true }).defaultNow().notNull(),
    dueDate: timestamp('due_date', { withTimezone: true }),
    subtotal: doublePrecision('subtotal').default(0).notNull(),
    taxAmount: doublePrecision('tax_amount').default(0).notNull(),
    discountAmount: doublePrecision('discount_amount').default(0).notNull(),
    totalAmount: doublePrecision('total_amount').default(0).notNull(),
    amountPaid: doublePrecision('amount_paid').default(0).notNull(),
    amountDue: doublePrecision('amount_due').default(0).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    notes: text('notes'),
    terms: text('terms'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgInvoiceNumUniqueIdx: uniqueIndex('invoices_org_invoice_num_idx').on(table.organizationId, table.invoiceNumber),
    orgCustomerIdx: index('invoices_org_customer_idx').on(table.organizationId, table.customerId),
    orgSalesOrderIdx: index('invoices_org_sales_order_idx').on(table.organizationId, table.salesOrderId),
    orgStatusIdx: index('invoices_org_status_idx').on(table.organizationId, table.status),
    orgDueDateIdx: index('invoices_org_due_date_idx').on(table.organizationId, table.dueDate),
  })
);

// ─── Invoice Line Items Table ────────────────────────────────────────────────
export const invoiceItems = pgTable(
  'invoice_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    invoiceId: uuid('invoice_id')
      .references(() => invoices.id, { onDelete: 'cascade' })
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
    orgInvoiceIdx: index('invoice_items_org_invoice_idx').on(table.organizationId, table.invoiceId),
  })
);

export type InvoiceEntity = typeof invoices.$inferSelect;
export type NewInvoiceEntity = typeof invoices.$inferInsert;
export type InvoiceItemEntity = typeof invoiceItems.$inferSelect;
export type NewInvoiceItemEntity = typeof invoiceItems.$inferInsert;
