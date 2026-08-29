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
    key: 'sales.order.update',
    name: 'Update Sales Order',
    description: 'Allows editing and updating existing sales orders and changing their status',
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
  // ─── Invoice Permissions ────────────────────────────────────────────────────
  {
    key: 'sales.invoice.view',
    name: 'View Invoices',
    description: 'Allows viewing invoices, their line items, and payment status',
    group: 'Invoices',
    module: 'sales',
  },
  {
    key: 'sales.invoice.create',
    name: 'Create Invoice',
    description: 'Allows creating new invoices and converting sales orders to invoices',
    group: 'Invoices',
    module: 'sales',
  },
  {
    key: 'sales.invoice.update',
    name: 'Update Invoice',
    description: 'Allows editing draft invoices and updating invoice status',
    group: 'Invoices',
    module: 'sales',
  },
  {
    key: 'sales.invoice.payment',
    name: 'Record Invoice Payment',
    description: 'Allows recording partial or full payments against invoices',
    group: 'Invoices',
    module: 'sales',
  },
  {
    key: 'sales.invoice.delete',
    name: 'Delete Invoice',
    description: 'Allows deleting draft or cancelled invoices',
    group: 'Invoices',
    module: 'sales',
  },
  // ─── Payment Permissions ────────────────────────────────────────────────────
  {
    key: 'sales.payment.view',
    name: 'View Payments',
    description: 'Allows viewing payment records and transaction history',
    group: 'Payments',
    module: 'sales',
  },
  {
    key: 'sales.payment.create',
    name: 'Record Payment',
    description: 'Allows recording payments against invoices',
    group: 'Payments',
    module: 'sales',
  },
  {
    key: 'sales.payment.refund',
    name: 'Refund / Void Payment',
    description: 'Allows marking payments as refunded or voided and reversing invoice balances',
    group: 'Payments',
    module: 'sales',
  },
  {
    key: 'sales.payment.delete',
    name: 'Delete Payment',
    description: 'Allows deleting failed or voided payment records',
    group: 'Payments',
    module: 'sales',
  },
];

// Register sales permissions into platform registry
PermissionRegistry.register(SALES_PERMISSIONS);
