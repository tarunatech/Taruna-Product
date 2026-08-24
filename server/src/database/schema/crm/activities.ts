import {
  pgTable,
  text,
  timestamp,
  uuid,
  index,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';
import { leads } from './leads';
import { opportunities } from './opportunities';
import { customers } from '../sales/customers';
import { contacts } from './contacts';

export const activityTypeEnum = ['CALL', 'MEETING', 'EMAIL', 'WHATSAPP', 'NOTE', 'DEMO', 'SITE_VISIT'] as const;
export type ActivityType = (typeof activityTypeEnum)[number];

export const activities = pgTable(
  'activities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    type: text('type', { enum: activityTypeEnum }).default('NOTE').notNull(),
    subject: text('subject').notNull(),
    description: text('description'),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'cascade' }),
    opportunityId: uuid('opportunity_id').references(() => opportunities.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'cascade' }),
    performedById: uuid('performed_by_id').references(() => users.id, { onDelete: 'set null' }),
    activityDate: timestamp('activity_date').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('activities_org_id_idx').on(table.organizationId),
    orgLeadIdx: index('activities_org_lead_idx').on(table.organizationId, table.leadId),
    orgOpportunityIdx: index('activities_org_opportunity_idx').on(table.organizationId, table.opportunityId),
    orgCustomerIdx: index('activities_org_customer_idx').on(table.organizationId, table.customerId),
  })
);

export type ActivityEntity = typeof activities.$inferSelect;
export type NewActivityEntity = typeof activities.$inferInsert;
