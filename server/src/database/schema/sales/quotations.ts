import {
  pgTable,
  text,
  timestamp,
  uuid,
  doublePrecision,
  integer,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { customers } from './customers';
import { users } from '../auth/users';

export const quotationStatusEnum = [
  'DRAFT',
  'SENT',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
] as const;
export type QuotationStatus = (typeof quotationStatusEnum)[number];

export const quotations = pgTable(
  'quotations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    quotationNumber: text('quotation_number').notNull(),
    customerId: uuid('customer_id')
      .references(() => customers.id, { onDelete: 'restrict' })
      .notNull(),
    status: text('status', { enum: quotationStatusEnum })
      .default('DRAFT')
      .notNull(),
    issueDate: timestamp('issue_date').defaultNow().notNull(),
    validUntil: timestamp('valid_until'),
    subtotal: doublePrecision('subtotal').default(0).notNull(),
    taxAmount: doublePrecision('tax_amount').default(0).notNull(),
    discountAmount: doublePrecision('discount_amount').default(0).notNull(),
    totalAmount: doublePrecision('total_amount').default(0).notNull(),
    currency: text('currency').default('USD').notNull(),
    notes: text('notes'),
    terms: text('terms'),
    createdById: uuid('created_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('quotations_org_id_idx').on(table.organizationId),
    orgQuoteNumberUniqueIdx: uniqueIndex('quotations_org_number_unique_idx').on(
      table.organizationId,
      table.quotationNumber
    ),
    orgCustomerIdx: index('quotations_org_customer_idx').on(
      table.organizationId,
      table.customerId
    ),
    orgStatusIdx: index('quotations_org_status_idx').on(
      table.organizationId,
      table.status
    ),
  })
);

export const quotationItems = pgTable(
  'quotation_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    quotationId: uuid('quotation_id')
      .references(() => quotations.id, { onDelete: 'cascade' })
      .notNull(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    itemDescription: text('item_description').notNull(),
    quantity: doublePrecision('quantity').default(1).notNull(),
    unitPrice: doublePrecision('unit_price').default(0).notNull(),
    taxRate: doublePrecision('tax_rate').default(0).notNull(),
    discount: doublePrecision('discount').default(0).notNull(),
    lineTotal: doublePrecision('line_total').default(0).notNull(),
    orderIndex: integer('order_index').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('quotation_items_org_id_idx').on(table.organizationId),
    quoteIdIdx: index('quotation_items_quote_id_idx').on(table.quotationId),
  })
);

export type QuotationEntity = typeof quotations.$inferSelect;
export type NewQuotationEntity = typeof quotations.$inferInsert;

export type QuotationItemEntity = typeof quotationItems.$inferSelect;
export type NewQuotationItemEntity = typeof quotationItems.$inferInsert;
