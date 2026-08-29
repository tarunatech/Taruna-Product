/**
 * Standard Permission Constants across Core & Common Modules
 */

export const PLATFORM_PERMISSIONS = {
  // Organization Administration
  ORGANIZATION_VIEW: 'platform.organization.view',
  ORGANIZATION_UPDATE: 'platform.organization.update',
  ORGANIZATION_MEMBERS_MANAGE: 'platform.organization.members.manage',

  // Roles & Permissions
  ROLES_VIEW: 'platform.roles.view',
  ROLES_MANAGE: 'platform.roles.manage',

  // Settings
  SETTINGS_VIEW: 'platform.settings.view',
  SETTINGS_UPDATE: 'platform.settings.update',

  // Audit Logs
  AUDIT_LOGS_VIEW: 'platform.audit.view',

  // Files
  FILES_UPLOAD: 'platform.files.upload',
  FILES_VIEW: 'platform.files.view',
  FILES_DELETE: 'platform.files.delete',
} as const;

export const MODULE_PERMISSION_TEMPLATES = {
  // Sales Module
  SALES_ORDER_VIEW: 'sales.order.view',
  SALES_ORDER_CREATE: 'sales.order.create',
  SALES_ORDER_UPDATE: 'sales.order.update',
  SALES_ORDER_DELETE: 'sales.order.delete',
  SALES_ORDER_APPROVE: 'sales.order.approve',

  // Inventory Module
  INVENTORY_STOCK_VIEW: 'inventory.stock.view',
  INVENTORY_STOCK_ADJUST: 'inventory.stock.adjust',
  INVENTORY_STOCK_TRANSFER: 'inventory.stock.transfer',

  // CRM Module
  CRM_LEAD_VIEW: 'crm.lead.view',
  CRM_LEAD_CREATE: 'crm.lead.create',
  CRM_LEAD_CONVERT: 'crm.lead.convert',

  // Purchase Module
  PURCHASE_ORDER_VIEW: 'purchase.order.view',
  PURCHASE_ORDER_CREATE: 'purchase.order.create',
  PURCHASE_ORDER_APPROVE: 'purchase.order.approve',

  // Accounting Module
  ACCOUNTING_JOURNAL_VIEW: 'accounting.journal.view',
  ACCOUNTING_JOURNAL_POST: 'accounting.journal.post',
} as const;
