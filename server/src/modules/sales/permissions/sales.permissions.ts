import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';
import { PermissionDefinition } from '../../../platform/contracts/rbac/rbac.types';

export const SALES_PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'sales.customer.view',
    name: 'View Customers',
    description: 'Allows viewing customer directory, profiles, and history',
    group: 'Customers',
    module: 'sales',
  },
  {
    key: 'sales.customer.create',
    name: 'Create Customer',
    description: 'Allows creating new customer records',
    group: 'Customers',
    module: 'sales',
  },
  {
    key: 'sales.customer.edit',
    name: 'Edit Customer',
    description: 'Allows updating existing customer information',
    group: 'Customers',
    module: 'sales',
  },
  {
    key: 'sales.customer.delete',
    name: 'Delete Customer',
    description: 'Allows deleting customer records',
    group: 'Customers',
    module: 'sales',
  },
  {
    key: 'sales.order.view',
    name: 'View Sales Orders',
    description: 'Allows viewing sales orders and quotations',
    group: 'Sales Orders',
    module: 'sales',
  },
  {
    key: 'sales.order.create',
    name: 'Create Sales Order',
    description: 'Allows drafting new sales orders',
    group: 'Sales Orders',
    module: 'sales',
  },
  {
    key: 'sales.order.approve',
    name: 'Approve Sales Order',
    description: 'Allows authorizing high-value sales orders',
    group: 'Sales Orders',
    module: 'sales',
  },
  {
    key: 'sales.order.delete',
    name: 'Delete Sales Order / Quotation',
    description: 'Allows deleting draft quotations and unconfirmed sales orders',
    group: 'Sales Orders',
    module: 'sales',
  },
];

// Register sales permissions into platform registry
PermissionRegistry.register(SALES_PERMISSIONS);
