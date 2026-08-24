import { pgTable, text, timestamp, uuid, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from '../auth/users';
import { organizations } from './organizations';

export const membershipStatusEnum = ['ACTIVE', 'INVITED', 'SUSPENDED'] as const;
export type MembershipStatus = (typeof membershipStatusEnum)[number];

export const organizationMemberships = pgTable(
  'organization_memberships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status', { enum: membershipStatusEnum }).default('ACTIVE').notNull(),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('org_membership_org_id_idx').on(table.organizationId),
    userIdIdx: index('org_membership_user_id_idx').on(table.userId),
    orgUserUniqueIdx: uniqueIndex('org_membership_org_user_unique_idx').on(
      table.organizationId,
      table.userId
    ),
  })
);

export type OrganizationMembershipEntity = typeof organizationMemberships.$inferSelect;
export type NewOrganizationMembershipEntity = typeof organizationMemberships.$inferInsert;
