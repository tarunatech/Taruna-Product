import { relations } from 'drizzle-orm';
import { users, features } from '../schema';

export const usersRelations = relations(users, ({ many }) => ({
  features: many(features),
}));

export const featuresRelations = relations(features, ({ one }) => ({
  createdBy: one(users, {
    fields: [features.createdById],
    references: [users.id],
  }),
}));
