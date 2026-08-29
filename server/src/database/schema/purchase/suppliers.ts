import { pgTable, text, timestamp, uuid, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const supplierStatusEnum = ['ACTIVE', 'INACTIVE', 'BLOCKED'] as const;
export type SupplierStatus = (typeof supplierStatusEnum)[number];

export const suppliers = pgTable(
  'suppliers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    supplierCode: text('supplier_code').notNull(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    address: text('address'),
    city: text('city'),
    state: text('state'),
    country: text('country'),
    postalCode: text('postal_code'),
    taxNumber: text('tax_number'),
    bankDetails: text('bank_details'),
    status: text('status', { enum: supplierStatusEnum }).default('ACTIVE').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('suppliers_org_id_idx').on(table.organizationId),
    orgSupplierCodeUniqueIdx: uniqueIndex('suppliers_org_supplier_code_unique_idx').on(
      table.organizationId,
      table.supplierCode
    ),
    orgEmailUniqueIdx: uniqueIndex('suppliers_org_email_unique_idx').on(
      table.organizationId,
      table.email
    ),
  })
);

export type SupplierEntity = typeof suppliers.$inferSelect;
export type NewSupplierEntity = typeof suppliers.$inferInsert;
