export type InvoiceStatus =
  | 'DRAFT'
  | 'SENT'
  | 'PAID'
  | 'OVERDUE'
  | 'CANCELLED';

export interface InvoiceFilterOptions {
  status?: InvoiceStatus;
  customerId?: string;
  salesOrderId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  overdue?: boolean;
  page?: number;
  limit?: number;
}

export interface CalculatedInvoiceItem {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
}

export interface CalculatedInvoiceTotals {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  amountDue: number;
  items: CalculatedInvoiceItem[];
}
