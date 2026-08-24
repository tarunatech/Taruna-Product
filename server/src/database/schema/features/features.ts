import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../auth/users';

export const features = pgTable('features', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  status: text('status', { enum: ['ACTIVE', 'INACTIVE', 'PENDING', 'ARCHIVED'] }).default('ACTIVE').notNull(),
  createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type FeatureEntity = typeof features.$inferSelect;
export type NewFeatureEntity = typeof features.$inferInsert;
