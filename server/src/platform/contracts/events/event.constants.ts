/**
 * Standard Domain Event Names across Modules
 */

export const STANDARD_DOMAIN_EVENTS = {
  // Master / Common
  CUSTOMER_CREATED: 'customer.created',
  CUSTOMER_UPDATED: 'customer.updated',

  // CRM
  CRM_LEAD_CREATED: 'crm.lead.created',
  CRM_LEAD_CONVERTED: 'crm.lead.converted',

  // Sales
  SALES_QUOTATION_CREATED: 'sales.quotation.created',
  SALES_QUOTATION_APPROVED: 'sales.quotation.approved',
  SALES_ORDER_CREATED: 'sales.order.created',
  SALES_ORDER_APPROVED: 'sales.order.approved',
  SALES_ORDER_CANCELLED: 'sales.order.cancelled',

  // Inventory
  INVENTORY_STOCK_UPDATED: 'inventory.stock.updated',
  INVENTORY_TRANSFER_COMPLETED: 'inventory.transfer.completed',

  // Purchase
  PURCHASE_ORDER_CREATED: 'purchase.order.created',
  PURCHASE_ORDER_APPROVED: 'purchase.order.approved',

  // Accounting
  INVOICE_CREATED: 'invoice.created',
  INVOICE_PAID: 'invoice.paid',
} as const;
