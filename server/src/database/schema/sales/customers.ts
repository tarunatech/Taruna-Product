import { pgTable, text, timestamp, uuid, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const customerStatusEnum = ['ACTIVE', 'INACTIVE', 'BLOCKED'] as const;
export type CustomerStatus = (typeof customerStatusEnum)[number];

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    customerCode: text('customer_code').notNull(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    address: text('address'),
    city: text('city'),
    state: text('state'),
    country: text('country'),
    postalCode: text('postal_code'),
    taxNumber: text('tax_number'),
    status: text('status', { enum: customerStatusEnum }).default('ACTIVE').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('customers_org_id_idx').on(table.organizationId),
    orgCustomerCodeUniqueIdx: uniqueIndex('customers_org_customer_code_unique_idx').on(
      table.organizationId,
      table.customerCode
    ),
    orgEmailUniqueIdx: uniqueIndex('customers_org_email_unique_idx').on(
      table.organizationId,
      table.email
    ),
  })
);

export type CustomerEntity = typeof customers.$inferSelect;
export type NewCustomerEntity = typeof customers.$inferInsert;
