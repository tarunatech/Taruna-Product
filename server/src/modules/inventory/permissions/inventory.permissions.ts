import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';
import { PermissionDefinition } from '../../../platform/contracts/rbac/rbac.types';

export const INVENTORY_PERMISSIONS: PermissionDefinition[] = [
  // ─── Categories ─────────────────────────────────────────────────────────────
  {
    key: 'inventory.category.view',
    name: 'View Categories',
    description: 'Allows viewing product categories and category hierarchies',
    group: 'Categories',
    module: 'inventory',
  },
  {
    key: 'inventory.category.create',
    name: 'Create Category',
    description: 'Allows creating new product categories',
    group: 'Categories',
    module: 'inventory',
  },
  {
    key: 'inventory.category.edit',
    name: 'Edit Category',
    description: 'Allows updating existing categories',
    group: 'Categories',
    module: 'inventory',
  },
  {
    key: 'inventory.category.delete',
    name: 'Delete Category',
    description: 'Allows deleting categories',
    group: 'Categories',
    module: 'inventory',
  },

  // ─── Warehouses ────────────────────────────────────────────────────────────
  {
    key: 'inventory.warehouse.view',
    name: 'View Warehouses',
    description: 'Allows viewing warehouse locations and configurations',
    group: 'Warehouses',
    module: 'inventory',
  },
  {
    key: 'inventory.warehouse.create',
    name: 'Create Warehouse',
    description: 'Allows creating new warehouse facilities',
    group: 'Warehouses',
    module: 'inventory',
  },
  {
    key: 'inventory.warehouse.edit',
    name: 'Edit Warehouse',
    description: 'Allows updating warehouse settings and default warehouse selection',
    group: 'Warehouses',
    module: 'inventory',
  },
  {
    key: 'inventory.warehouse.delete',
    name: 'Delete Warehouse',
    description: 'Allows deleting empty or inactive warehouses',
    group: 'Warehouses',
    module: 'inventory',
  },

  // ─── Products ──────────────────────────────────────────────────────────────
  {
    key: 'inventory.product.view',
    name: 'View Products',
    description: 'Allows viewing product catalog, pricing, and details',
    group: 'Products',
    module: 'inventory',
  },
  {
    key: 'inventory.product.create',
    name: 'Create Product',
    description: 'Allows adding new products to the catalog',
    group: 'Products',
    module: 'inventory',
  },
  {
    key: 'inventory.product.edit',
    name: 'Edit Product',
    description: 'Allows editing product details, prices, and thresholds',
    group: 'Products',
    module: 'inventory',
  },
  {
    key: 'inventory.product.delete',
    name: 'Delete Product',
    description: 'Allows archiving or deleting products',
    group: 'Products',
    module: 'inventory',
  },

  // ─── Stock Levels & Ledger ──────────────────────────────────────────────────
  {
    key: 'inventory.stock.view',
    name: 'View Stock Levels',
    description: 'Allows viewing stock on hand, reserved stock, and available inventory',
    group: 'Stock Levels',
    module: 'inventory',
  },

  // ─── Stock Transfers ────────────────────────────────────────────────────────
  {
    key: 'inventory.transfer.view',
    name: 'View Transfers',
    description: 'Allows viewing inter-warehouse transfer records',
    group: 'Stock Transfers',
    module: 'inventory',
  },
  {
    key: 'inventory.transfer.create',
    name: 'Create Transfer',
    description: 'Allows drafting new stock transfers between warehouses',
    group: 'Stock Transfers',
    module: 'inventory',
  },
  {
    key: 'inventory.transfer.complete',
    name: 'Complete / Receive Transfer',
    description: 'Allows executing and completing stock transfers, updating warehouse ledgers',
    group: 'Stock Transfers',
    module: 'inventory',
  },
  {
    key: 'inventory.transfer.cancel',
    name: 'Cancel Transfer',
    description: 'Allows cancelling pending or transit stock transfers',
    group: 'Stock Transfers',
    module: 'inventory',
  },

  // ─── Stock Adjustments ──────────────────────────────────────────────────────
  {
    key: 'inventory.adjustment.view',
    name: 'View Adjustments',
    description: 'Allows viewing inventory count adjustments and discrepancy reports',
    group: 'Stock Adjustments',
    module: 'inventory',
  },
  {
    key: 'inventory.adjustment.create',
    name: 'Create Adjustment',
    description: 'Allows drafting inventory adjustments for damage, loss, or count corrections',
    group: 'Stock Adjustments',
    module: 'inventory',
  },
  {
    key: 'inventory.adjustment.apply',
    name: 'Apply Adjustment',
    description: 'Allows approving and applying stock adjustments to update live stock ledgers',
    group: 'Stock Adjustments',
    module: 'inventory',
  },
  {
    key: 'inventory.adjustment.cancel',
    name: 'Cancel Adjustment',
    description: 'Allows cancelling draft stock adjustments',
    group: 'Stock Adjustments',
    module: 'inventory',
  },
];

// Register inventory permissions into platform registry
PermissionRegistry.register(INVENTORY_PERMISSIONS);
