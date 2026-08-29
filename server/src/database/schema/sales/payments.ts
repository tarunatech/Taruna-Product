import {
  pgTable,
  uuid,
  text,
  timestamp,
  varchar,
  doublePrecision,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { customers } from './customers';
import { invoices } from './invoices';
import { users } from '../auth/users';

export const paymentMethodEnum = [
  'CASH',
  'BANK_TRANSFER',
  'CHEQUE',
  'ONLINE',
  'UPI',
] as const;

export const paymentStatusEnum = [
  'COMPLETED',
  'FAILED',
  'REFUNDED',
  'VOIDED',
] as const;

export type PaymentMethod = (typeof paymentMethodEnum)[number];
export type PaymentStatus = (typeof paymentStatusEnum)[number];

// ─── Payments Table ──────────────────────────────────────────────────────────
export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    paymentNumber: text('payment_number').notNull(),
    invoiceId: uuid('invoice_id')
      .references(() => invoices.id, { onDelete: 'restrict' })
      .notNull(),
    customerId: uuid('customer_id')
      .references(() => customers.id, { onDelete: 'restrict' })
      .notNull(),
    paymentMethod: text('payment_method', { enum: paymentMethodEnum })
      .notNull(),
    status: text('status', { enum: paymentStatusEnum })
      .default('COMPLETED')
      .notNull(),
    amount: doublePrecision('amount').notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    paymentDate: timestamp('payment_date', { withTimezone: true }).defaultNow().notNull(),
    reference: text('reference'),
    notes: text('notes'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgPaymentNumUniqueIdx: uniqueIndex('payments_org_payment_num_idx').on(
      table.organizationId,
      table.paymentNumber
    ),
    orgInvoiceIdx: index('payments_org_invoice_idx').on(
      table.organizationId,
      table.invoiceId
    ),
    orgCustomerIdx: index('payments_org_customer_idx').on(
      table.organizationId,
      table.customerId
    ),
    orgStatusIdx: index('payments_org_status_idx').on(
      table.organizationId,
      table.status
    ),
    orgPaymentDateIdx: index('payments_org_payment_date_idx').on(
      table.organizationId,
      table.paymentDate
    ),
    orgMethodIdx: index('payments_org_method_idx').on(
      table.organizationId,
      table.paymentMethod
    ),
  })
);

export type PaymentEntity = typeof payments.$inferSelect;
export type NewPaymentEntity = typeof payments.$inferInsert;
