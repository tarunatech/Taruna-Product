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
import { leads } from './leads';

export const opportunityStageEnum = [
  'QUALIFICATION',
  'PROPOSAL',
  'NEGOTIATION',
  'CLOSED_WON',
  'CLOSED_LOST',
] as const;
export type OpportunityStage = (typeof opportunityStageEnum)[number];

export const opportunities = pgTable(
  'opportunities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    opportunityNumber: text('opportunity_number').notNull(),
    name: text('name').notNull(),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id'),
    stage: text('stage', { enum: opportunityStageEnum }).default('QUALIFICATION').notNull(),
    assignedToId: uuid('assigned_to_id').references(() => users.id, { onDelete: 'set null' }),
    expectedValue: doublePrecision('expected_value').default(0).notNull(),
    probability: doublePrecision('probability').default(20).notNull(),
    currency: text('currency').default('USD').notNull(),
    expectedCloseDate: timestamp('expected_close_date'),
    description: text('description'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('opportunities_org_id_idx').on(table.organizationId),
    orgNumberUniqueIdx: uniqueIndex('opportunities_org_number_unique_idx').on(
      table.organizationId,
      table.opportunityNumber
    ),
    orgStageIdx: index('opportunities_org_stage_idx').on(table.organizationId, table.stage),
    orgCustomerIdx: index('opportunities_org_customer_idx').on(
      table.organizationId,
      table.customerId
    ),
  })
);

export type OpportunityEntity = typeof opportunities.$inferSelect;
export type NewOpportunityEntity = typeof opportunities.$inferInsert;
