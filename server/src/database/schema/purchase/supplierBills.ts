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

export const supplierBillStatusEnum = [
  'DRAFT',
  'RECEIVED',
  'PAID',
  'OVERDUE',
  'CANCELLED',
] as const;

export const supplierBillPaymentMethodEnum = [
  'CASH',
  'BANK_TRANSFER',
  'CHEQUE',
  'ONLINE',
  'UPI',
] as const;

export type SupplierBillStatus = (typeof supplierBillStatusEnum)[number];
export type SupplierBillPaymentMethod = (typeof supplierBillPaymentMethodEnum)[number];

// ─── Supplier Bills Header Table ──────────────────────────────────────────────
export const supplierBills = pgTable(
  'supplier_bills',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    billNumber: text('bill_number').notNull(),
    supplierId: uuid('supplier_id')
      .references(() => suppliers.id, { onDelete: 'restrict' })
      .notNull(),
    purchaseOrderId: uuid('purchase_order_id')
      .references(() => purchaseOrders.id, { onDelete: 'set null' }),
    status: text('status', { enum: supplierBillStatusEnum })
      .default('DRAFT')
      .notNull(),
    billDate: timestamp('bill_date', { withTimezone: true }).defaultNow().notNull(),
    dueDate: timestamp('due_date', { withTimezone: true }),
    subtotal: doublePrecision('subtotal').default(0).notNull(),
    taxAmount: doublePrecision('tax_amount').default(0).notNull(),
    discountAmount: doublePrecision('discount_amount').default(0).notNull(),
    totalAmount: doublePrecision('total_amount').default(0).notNull(),
    amountPaid: doublePrecision('amount_paid').default(0).notNull(),
    amountDue: doublePrecision('amount_due').default(0).notNull(),
    currency: text('currency').default('USD').notNull(),
    paymentMethod: text('payment_method', { enum: supplierBillPaymentMethodEnum }),
    paymentReference: text('payment_reference'),
    notes: text('notes'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgBillNumUniqueIdx: uniqueIndex('supplier_bills_org_bill_num_idx').on(
      table.organizationId,
      table.billNumber
    ),
    orgSupplierIdx: index('supplier_bills_org_supplier_idx').on(
      table.organizationId,
      table.supplierId
    ),
    orgOrderIdx: index('supplier_bills_org_order_idx').on(
      table.organizationId,
      table.purchaseOrderId
    ),
    orgStatusIdx: index('supplier_bills_org_status_idx').on(
      table.organizationId,
      table.status
    ),
    orgBillDateIdx: index('supplier_bills_org_bill_date_idx').on(
      table.organizationId,
      table.billDate
    ),
    orgDueDateIdx: index('supplier_bills_org_due_date_idx').on(
      table.organizationId,
      table.dueDate
    ),
  })
);

// ─── Supplier Bill Line Items Table ──────────────────────────────────────────
export const supplierBillItems = pgTable(
  'supplier_bill_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    supplierBillId: uuid('supplier_bill_id')
      .references(() => supplierBills.id, { onDelete: 'cascade' })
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
    orgBillIdx: index('supplier_bill_items_org_bill_idx').on(
      table.organizationId,
      table.supplierBillId
    ),
  })
);

export type SupplierBillEntity = typeof supplierBills.$inferSelect;
export type NewSupplierBillEntity = typeof supplierBills.$inferInsert;
export type SupplierBillItemEntity = typeof supplierBillItems.$inferSelect;
export type NewSupplierBillItemEntity = typeof supplierBillItems.$inferInsert;
