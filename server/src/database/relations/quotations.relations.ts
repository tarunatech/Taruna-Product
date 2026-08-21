import { relations } from 'drizzle-orm';
import { organizations } from '../schema/organizations';
import { customers } from '../schema/customers';
import { users } from '../schema/users';
import { quotations, quotationItems } from '../schema/quotations';

export const customersQuotationsRelations = relations(customers, ({ many }) => ({
  quotations: many(quotations),
}));

export const quotationsRelations = relations(quotations, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [quotations.organizationId],
    references: [organizations.id],
  }),
  customer: one(customers, {
    fields: [quotations.customerId],
    references: [customers.id],
  }),
  createdBy: one(users, {
    fields: [quotations.createdById],
    references: [users.id],
  }),
  items: many(quotationItems),
}));

export const quotationItemsRelations = relations(quotationItems, ({ one }) => ({
  quotation: one(quotations, {
    fields: [quotationItems.quotationId],
    references: [quotations.id],
  }),
  organization: one(organizations, {
    fields: [quotationItems.organizationId],
    references: [organizations.id],
  }),
}));
