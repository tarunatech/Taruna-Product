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

export const followupStatusEnum = ['PENDING', 'COMPLETED', 'CANCELLED'] as const;
export type FollowupStatus = (typeof followupStatusEnum)[number];

export const followupPriorityEnum = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type FollowupPriority = (typeof followupPriorityEnum)[number];

export const followups = pgTable(
  'followups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    notes: text('notes'),
    scheduledAt: timestamp('scheduled_at').notNull(),
    status: text('status', { enum: followupStatusEnum }).default('PENDING').notNull(),
    priority: text('priority', { enum: followupPriorityEnum }).default('MEDIUM').notNull(),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'cascade' }),
    opportunityId: uuid('opportunity_id').references(() => opportunities.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'cascade' }),
    assignedToId: uuid('assigned_to_id').references(() => users.id, { onDelete: 'set null' }),
    completedById: uuid('completed_by_id').references(() => users.id, { onDelete: 'set null' }),
    completedAt: timestamp('completed_at'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('followups_org_id_idx').on(table.organizationId),
    orgStatusIdx: index('followups_org_status_idx').on(table.organizationId, table.status),
    orgAssignedIdx: index('followups_org_assigned_idx').on(table.organizationId, table.assignedToId),
    orgScheduledIdx: index('followups_org_scheduled_idx').on(table.organizationId, table.scheduledAt),
  })
);

export type FollowupEntity = typeof followups.$inferSelect;
export type NewFollowupEntity = typeof followups.$inferInsert;
