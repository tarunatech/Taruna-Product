import {
  pgTable,
  text,
  timestamp,
  uuid,
  doublePrecision,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';
import { customers } from '../sales/customers';

export const leadStatusEnum = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'] as const;
export type LeadStatus = (typeof leadStatusEnum)[number];

export const leadSourceEnum = [
  'WEBSITE',
  'WHATSAPP',
  'REFERRAL',
  'FACEBOOK',
  'INSTAGRAM',
  'GOOGLE_ADS',
  'EMAIL',
  'COLD_CALL',
  'EXHIBITION',
  'OTHER',
] as const;
export type LeadSource = (typeof leadSourceEnum)[number];

export const leads = pgTable(
  'leads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    leadNumber: text('lead_number').notNull(),
    title: text('title').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name'),
    companyName: text('company_name'),
    email: text('email'),
    phone: text('phone'),
    source: text('source', { enum: leadSourceEnum }).default('WEBSITE').notNull(),
    status: text('status', { enum: leadStatusEnum }).default('NEW').notNull(),
    assignedToId: uuid('assigned_to_id').references(() => users.id, { onDelete: 'set null' }),
    estimatedValue: doublePrecision('estimated_value').default(0).notNull(),
    currency: text('currency').default('USD').notNull(),
    description: text('description'),
    requirementDetails: text('requirement_details'),
    expectedCloseDate: timestamp('expected_close_date'),
    convertedCustomerId: uuid('converted_customer_id').references(() => customers.id, {
      onDelete: 'set null',
    }),
    convertedContactId: uuid('converted_contact_id'),
    convertedOpportunityId: uuid('converted_opportunity_id'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('leads_org_id_idx').on(table.organizationId),
    orgLeadNumberUniqueIdx: uniqueIndex('leads_org_lead_number_unique_idx').on(
      table.organizationId,
      table.leadNumber
    ),
    orgStatusIdx: index('leads_org_status_idx').on(table.organizationId, table.status),
    orgAssignedIdx: index('leads_org_assigned_idx').on(table.organizationId, table.assignedToId),
  })
);

export type LeadEntity = typeof leads.$inferSelect;
export type NewLeadEntity = typeof leads.$inferInsert;
