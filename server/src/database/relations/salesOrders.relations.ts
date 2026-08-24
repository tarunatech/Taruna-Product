import { relations } from 'drizzle-orm';
import { salesOrders, salesOrderItems } from '../schema/salesOrders';
import { organizations } from '../schema/organizations';
import { customers } from '../schema/customers';
import { quotations } from '../schema/quotations';
import { users } from '../schema/users';

export const salesOrdersRelations = relations(salesOrders, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [salesOrders.organizationId],
    references: [organizations.id],
  }),
  customer: one(customers, {
    fields: [salesOrders.customerId],
    references: [customers.id],
  }),
  quotation: one(quotations, {
    fields: [salesOrders.quotationId],
    references: [quotations.id],
  }),
  createdBy: one(users, {
    fields: [salesOrders.createdById],
    references: [users.id],
  }),
  items: many(salesOrderItems),
}));

export const salesOrderItemsRelations = relations(salesOrderItems, ({ one }) => ({
  organization: one(organizations, {
    fields: [salesOrderItems.organizationId],
    references: [organizations.id],
  }),
  salesOrder: one(salesOrders, {
    fields: [salesOrderItems.salesOrderId],
    references: [salesOrders.id],
  }),
}));
