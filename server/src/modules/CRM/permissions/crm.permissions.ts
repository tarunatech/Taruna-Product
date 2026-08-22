import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';
import { PermissionDefinition } from '../../../platform/contracts/rbac/rbac.types';

export const CRM_PERMISSIONS: PermissionDefinition[] = [
  // Leads
  {
    key: 'crm.leads.view',
    name: 'View Leads',
    description: 'Allows viewing leads directory, details, and status',
    group: 'Leads',
    module: 'crm',
  },
  {
    key: 'crm.leads.create',
    name: 'Create Lead',
    description: 'Allows creating new lead records',
    group: 'Leads',
    module: 'crm',
  },
  {
    key: 'crm.leads.update',
    name: 'Update Lead',
    description: 'Allows updating lead details, status, and stage',
    group: 'Leads',
    module: 'crm',
  },
  {
    key: 'crm.leads.delete',
    name: 'Delete Lead',
    description: 'Allows deleting or archiving leads',
    group: 'Leads',
    module: 'crm',
  },
  {
    key: 'crm.leads.assign',
    name: 'Assign Lead',
    description: 'Allows assigning leads to sales representatives',
    group: 'Leads',
    module: 'crm',
  },
  {
    key: 'crm.leads.convert',
    name: 'Convert Lead',
    description: 'Allows converting a qualified lead into Customer, Contact, and Opportunity',
    group: 'Leads',
    module: 'crm',
  },

  // Opportunities
  {
    key: 'crm.opportunities.view',
    name: 'View Opportunities',
    description: 'Allows viewing sales opportunities and pipeline',
    group: 'Opportunities',
    module: 'crm',
  },
  {
    key: 'crm.opportunities.create',
    name: 'Create Opportunity',
    description: 'Allows creating new deals and sales opportunities',
    group: 'Opportunities',
    module: 'crm',
  },
  {
    key: 'crm.opportunities.update',
    name: 'Update Opportunity',
    description: 'Allows updating opportunity stage, probability, and value',
    group: 'Opportunities',
    module: 'crm',
  },
  {
    key: 'crm.opportunities.delete',
    name: 'Delete Opportunity',
    description: 'Allows deleting sales opportunities',
    group: 'Opportunities',
    module: 'crm',
  },

  // Customers
  {
    key: 'crm.customers.view',
    name: 'View Customers',
    description: 'Allows viewing CRM customers',
    group: 'Customers',
    module: 'crm',
  },
  {
    key: 'crm.customers.create',
    name: 'Create Customer',
    description: 'Allows creating customer records in CRM',
    group: 'Customers',
    module: 'crm',
  },
  {
    key: 'crm.customers.update',
    name: 'Update Customer',
    description: 'Allows editing customer profile details',
    group: 'Customers',
    module: 'crm',
  },
  {
    key: 'crm.customers.delete',
    name: 'Delete Customer',
    description: 'Allows deleting customer records',
    group: 'Customers',
    module: 'crm',
  },

  // Contacts
  {
    key: 'crm.contacts.view',
    name: 'View Contacts',
    description: 'Allows viewing customer contact persons',
    group: 'Contacts',
    module: 'crm',
  },
  {
    key: 'crm.contacts.create',
    name: 'Create Contact',
    description: 'Allows adding contact persons for customers',
    group: 'Contacts',
    module: 'crm',
  },
  {
    key: 'crm.contacts.update',
    name: 'Update Contact',
    description: 'Allows editing contact person details',
    group: 'Contacts',
    module: 'crm',
  },
  {
    key: 'crm.contacts.delete',
    name: 'Delete Contact',
    description: 'Allows deleting contact persons',
    group: 'Contacts',
    module: 'crm',
  },

  // Activities
  {
    key: 'crm.activities.view',
    name: 'View Activities',
    description: 'Allows viewing CRM activity logs and interactions',
    group: 'Activities',
    module: 'crm',
  },
  {
    key: 'crm.activities.create',
    name: 'Create Activity',
    description: 'Allows logging new activities (Calls, Meetings, Notes)',
    group: 'Activities',
    module: 'crm',
  },
  {
    key: 'crm.activities.update',
    name: 'Update Activity',
    description: 'Allows editing logged activities',
    group: 'Activities',
    module: 'crm',
  },
  {
    key: 'crm.activities.delete',
    name: 'Delete Activity',
    description: 'Allows deleting activity logs',
    group: 'Activities',
    module: 'crm',
  },

  // Follow-ups
  {
    key: 'crm.followups.view',
    name: 'View Followups',
    description: 'Allows viewing scheduled follow-ups and tasks',
    group: 'Followups',
    module: 'crm',
  },
  {
    key: 'crm.followups.create',
    name: 'Create Followup',
    description: 'Allows scheduling new follow-ups',
    group: 'Followups',
    module: 'crm',
  },
  {
    key: 'crm.followups.update',
    name: 'Update Followup',
    description: 'Allows updating follow-up schedules or status',
    group: 'Followups',
    module: 'crm',
  },
  {
    key: 'crm.followups.delete',
    name: 'Delete Followup',
    description: 'Allows deleting scheduled follow-ups',
    group: 'Followups',
    module: 'crm',
  },

  // Dashboard
  {
    key: 'crm.dashboard.view',
    name: 'View CRM Dashboard',
    description: 'Allows viewing CRM metrics, pipeline summary, and performance overview',
    group: 'Dashboard',
    module: 'crm',
  },
];

PermissionRegistry.register(CRM_PERMISSIONS);
