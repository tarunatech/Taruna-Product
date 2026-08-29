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
import { users } from '../auth/users';

export const purchaseRequestStatusEnum = [
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
  'CONVERTED',
  'CANCELLED',
] as const;

export type PurchaseRequestStatus = (typeof purchaseRequestStatusEnum)[number];

// ─── Purchase Requests Header Table ─────────────────────────────────────────
export const purchaseRequests = pgTable(
  'purchase_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    requestNumber: text('request_number').notNull(),
    supplierId: uuid('supplier_id')
      .references(() => suppliers.id, { onDelete: 'set null' }),
    status: text('status', { enum: purchaseRequestStatusEnum })
      .default('DRAFT')
      .notNull(),
    requestDate: timestamp('request_date', { withTimezone: true }).defaultNow().notNull(),
    requiredBy: timestamp('required_by', { withTimezone: true }),
    subtotal: doublePrecision('subtotal').default(0).notNull(),
    taxAmount: doublePrecision('tax_amount').default(0).notNull(),
    discountAmount: doublePrecision('discount_amount').default(0).notNull(),
    totalAmount: doublePrecision('total_amount').default(0).notNull(),
    currency: text('currency').default('USD').notNull(),
    notes: text('notes'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    approvedById: uuid('approved_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orgRequestNumUniqueIdx: uniqueIndex('purchase_requests_org_req_num_idx').on(
      table.organizationId,
      table.requestNumber
    ),
    orgSupplierIdx: index('purchase_requests_org_supplier_idx').on(
      table.organizationId,
      table.supplierId
    ),
    orgStatusIdx: index('purchase_requests_org_status_idx').on(
      table.organizationId,
      table.status
    ),
    orgRequestDateIdx: index('purchase_requests_org_req_date_idx').on(
      table.organizationId,
      table.requestDate
    ),
  })
);

// ─── Purchase Request Line Items Table ───────────────────────────────────────
export const purchaseRequestItems = pgTable(
  'purchase_request_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    purchaseRequestId: uuid('purchase_request_id')
      .references(() => purchaseRequests.id, { onDelete: 'cascade' })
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
    orgRequestIdx: index('purchase_request_items_org_req_idx').on(
      table.organizationId,
      table.purchaseRequestId
    ),
  })
);

export type PurchaseRequestEntity = typeof purchaseRequests.$inferSelect;
export type NewPurchaseRequestEntity = typeof purchaseRequests.$inferInsert;
export type PurchaseRequestItemEntity = typeof purchaseRequestItems.$inferSelect;
export type NewPurchaseRequestItemEntity = typeof purchaseRequestItems.$inferInsert;
