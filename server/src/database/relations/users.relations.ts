import { relations } from 'drizzle-orm';
import { users } from '../schema/users';
import { features } from '../schema/features';

export const usersRelations = relations(users, ({ many }) => ({
  features: many(features),
}));

export const featuresRelations = relations(features, ({ one }) => ({
  createdBy: one(users, {
    fields: [features.createdById],
    references: [users.id],
  }),
}));
