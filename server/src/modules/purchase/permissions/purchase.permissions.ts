import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';
import { PermissionDefinition } from '../../../platform/contracts/rbac/rbac.types';

export const PURCHASE_PERMISSIONS: PermissionDefinition[] = [
  // ─── Supplier Permissions ────────────────────────────────────────────────────
  {
    key: 'purchase.supplier.view',
    name: 'View Suppliers',
    description: 'Allows viewing supplier directory, profiles, and history',
    group: 'Suppliers',
    module: 'purchase',
  },
  {
    key: 'purchase.supplier.create',
    name: 'Create Supplier',
    description: 'Allows creating new supplier records',
    group: 'Suppliers',
    module: 'purchase',
  },
  {
    key: 'purchase.supplier.edit',
    name: 'Edit Supplier',
    description: 'Allows updating existing supplier information',
    group: 'Suppliers',
    module: 'purchase',
  },
  {
    key: 'purchase.supplier.delete',
    name: 'Delete Supplier',
    description: 'Allows deleting supplier records',
    group: 'Suppliers',
    module: 'purchase',
  },
  // ─── Purchase Request Permissions ────────────────────────────────────────────
  {
    key: 'purchase.request.view',
    name: 'View Purchase Requests',
    description: 'Allows viewing purchase requests and their line items',
    group: 'Purchase Requests',
    module: 'purchase',
  },
  {
    key: 'purchase.request.create',
    name: 'Create Purchase Request',
    description: 'Allows creating new purchase requests',
    group: 'Purchase Requests',
    module: 'purchase',
  },
  {
    key: 'purchase.request.update',
    name: 'Update Purchase Request',
    description: 'Allows editing draft purchase requests and their line items',
    group: 'Purchase Requests',
    module: 'purchase',
  },
  {
    key: 'purchase.request.approve',
    name: 'Approve / Reject Purchase Request',
    description: 'Allows approving or rejecting submitted purchase requests',
    group: 'Purchase Requests',
    module: 'purchase',
  },
  {
    key: 'purchase.request.delete',
    name: 'Delete Purchase Request',
    description: 'Allows deleting draft or cancelled purchase requests',
    group: 'Purchase Requests',
    module: 'purchase',
  },
  // ─── Purchase Order Permissions ──────────────────────────────────────────────
  {
    key: 'purchase.order.view',
    name: 'View Purchase Orders',
    description: 'Allows viewing purchase orders and their line items',
    group: 'Purchase Orders',
    module: 'purchase',
  },
  {
    key: 'purchase.order.create',
    name: 'Create Purchase Order',
    description: 'Allows creating new purchase orders',
    group: 'Purchase Orders',
    module: 'purchase',
  },
  {
    key: 'purchase.order.update',
    name: 'Update Purchase Order',
    description: 'Allows editing purchase orders and updating their status',
    group: 'Purchase Orders',
    module: 'purchase',
  },
  {
    key: 'purchase.order.delete',
    name: 'Delete Purchase Order',
    description: 'Allows deleting draft or cancelled purchase orders',
    group: 'Purchase Orders',
    module: 'purchase',
  },
  // ─── Receipt Permissions ─────────────────────────────────────────────────────
  {
    key: 'purchase.receipt.view',
    name: 'View Receipts (GRN)',
    description: 'Allows viewing goods receipt notes and their line items',
    group: 'Receipts',
    module: 'purchase',
  },
  {
    key: 'purchase.receipt.create',
    name: 'Create Receipt (GRN)',
    description: 'Allows creating new goods receipt notes',
    group: 'Receipts',
    module: 'purchase',
  },
  {
    key: 'purchase.receipt.update',
    name: 'Update Receipt (GRN)',
    description: 'Allows editing draft receipts and updating their status',
    group: 'Receipts',
    module: 'purchase',
  },
  {
    key: 'purchase.receipt.delete',
    name: 'Delete Receipt (GRN)',
    description: 'Allows deleting draft or cancelled goods receipt notes',
    group: 'Receipts',
    module: 'purchase',
  },
  // ─── Supplier Bill Permissions ───────────────────────────────────────────────
  {
    key: 'purchase.bill.view',
    name: 'View Supplier Bills',
    description: 'Allows viewing supplier bills, their line items, and payment status',
    group: 'Supplier Bills',
    module: 'purchase',
  },
  {
    key: 'purchase.bill.create',
    name: 'Create Supplier Bill',
    description: 'Allows creating new supplier bills',
    group: 'Supplier Bills',
    module: 'purchase',
  },
  {
    key: 'purchase.bill.update',
    name: 'Update Supplier Bill',
    description: 'Allows editing draft bills and updating bill status',
    group: 'Supplier Bills',
    module: 'purchase',
  },
  {
    key: 'purchase.bill.payment',
    name: 'Record Bill Payment',
    description: 'Allows recording partial or full payments against supplier bills',
    group: 'Supplier Bills',
    module: 'purchase',
  },
  {
    key: 'purchase.bill.delete',
    name: 'Delete Supplier Bill',
    description: 'Allows deleting draft or cancelled supplier bills',
    group: 'Supplier Bills',
    module: 'purchase',
  },
];

// Register purchase permissions into platform registry
PermissionRegistry.register(PURCHASE_PERMISSIONS);
