import { relations } from 'drizzle-orm';
import { payments } from '../schema/payments';
import { organizations } from '../schema/organizations';
import { customers } from '../schema/customers';
import { invoices } from '../schema/invoices';
import { users } from '../schema/users';

export const paymentsRelations = relations(payments, ({ one }) => ({
  organization: one(organizations, {
    fields: [payments.organizationId],
    references: [organizations.id],
  }),
  invoice: one(invoices, {
    fields: [payments.invoiceId],
    references: [invoices.id],
  }),
  customer: one(customers, {
    fields: [payments.customerId],
    references: [customers.id],
  }),
  createdBy: one(users, {
    fields: [payments.createdById],
    references: [users.id],
  }),
}));
