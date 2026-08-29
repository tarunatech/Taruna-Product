import {
  pgTable,
  text,
  timestamp,
  uuid,
  boolean,
  index,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { customers } from '../sales/customers';

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    customerId: uuid('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    email: text('email'),
    phone: text('phone'),
    roleTitle: text('role_title'),
    department: text('department'),
    isPrimary: boolean('is_primary').default(false).notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('contacts_org_id_idx').on(table.organizationId),
    orgCustomerIdx: index('contacts_org_customer_idx').on(
      table.organizationId,
      table.customerId
    ),
  })
);

export type ContactEntity = typeof contacts.$inferSelect;
export type NewContactEntity = typeof contacts.$inferInsert;
