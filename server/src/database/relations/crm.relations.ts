import { relations } from 'drizzle-orm';
import { organizations } from '../schema/organizations';
import { users } from '../schema/users';
import { customers } from '../schema/customers';
import { leads } from '../schema/leads';
import { opportunities } from '../schema/opportunities';
import { contacts } from '../schema/contacts';
import { activities } from '../schema/activities';
import { followups } from '../schema/followups';

export const leadsRelations = relations(leads, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [leads.organizationId],
    references: [organizations.id],
  }),
  assignedTo: one(users, {
    fields: [leads.assignedToId],
    references: [users.id],
  }),
  createdBy: one(users, {
    fields: [leads.createdById],
    references: [users.id],
  }),
  convertedCustomer: one(customers, {
    fields: [leads.convertedCustomerId],
    references: [customers.id],
  }),
  opportunities: many(opportunities),
  activities: many(activities),
  followups: many(followups),
}));

export const opportunitiesRelations = relations(opportunities, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [opportunities.organizationId],
    references: [organizations.id],
  }),
  lead: one(leads, {
    fields: [opportunities.leadId],
    references: [leads.id],
  }),
  customer: one(customers, {
    fields: [opportunities.customerId],
    references: [customers.id],
  }),
  assignedTo: one(users, {
    fields: [opportunities.assignedToId],
    references: [users.id],
  }),
  createdBy: one(users, {
    fields: [opportunities.createdById],
    references: [users.id],
  }),
  activities: many(activities),
  followups: many(followups),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [contacts.organizationId],
    references: [organizations.id],
  }),
  customer: one(customers, {
    fields: [contacts.customerId],
    references: [customers.id],
  }),
  activities: many(activities),
}));

export const activitiesRelations = relations(activities, ({ one }) => ({
  organization: one(organizations, {
    fields: [activities.organizationId],
    references: [organizations.id],
  }),
  lead: one(leads, {
    fields: [activities.leadId],
    references: [leads.id],
  }),
  opportunity: one(opportunities, {
    fields: [activities.opportunityId],
    references: [opportunities.id],
  }),
  customer: one(customers, {
    fields: [activities.customerId],
    references: [customers.id],
  }),
  contact: one(contacts, {
    fields: [activities.contactId],
    references: [contacts.id],
  }),
  performedBy: one(users, {
    fields: [activities.performedById],
    references: [users.id],
  }),
}));

export const followupsRelations = relations(followups, ({ one }) => ({
  organization: one(organizations, {
    fields: [followups.organizationId],
    references: [organizations.id],
  }),
  lead: one(leads, {
    fields: [followups.leadId],
    references: [leads.id],
  }),
  opportunity: one(opportunities, {
    fields: [followups.opportunityId],
    references: [opportunities.id],
  }),
  customer: one(customers, {
    fields: [followups.customerId],
    references: [customers.id],
  }),
  assignedTo: one(users, {
    fields: [followups.assignedToId],
    references: [users.id],
  }),
  completedBy: one(users, {
    fields: [followups.completedById],
    references: [users.id],
  }),
  createdBy: one(users, {
    fields: [followups.createdById],
    references: [users.id],
  }),
}));
