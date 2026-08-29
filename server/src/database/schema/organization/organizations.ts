import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const organizationStatusEnum = ['ACTIVE', 'SUSPENDED'] as const;
export type OrganizationStatus = (typeof organizationStatusEnum)[number];

export const organizations = pgTable('organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  currency: text('currency').default('USD').notNull(),
  timezone: text('timezone').default('UTC').notNull(),
  status: text('status', { enum: organizationStatusEnum }).default('ACTIVE').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type OrganizationEntity = typeof organizations.$inferSelect;
export type NewOrganizationEntity = typeof organizations.$inferInsert;
