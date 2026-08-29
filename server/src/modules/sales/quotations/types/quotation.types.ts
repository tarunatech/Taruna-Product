export type QuotationStatus =
  | 'DRAFT'
  | 'SENT'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'EXPIRED';

export interface QuotationFilterOptions {
  status?: QuotationStatus;
  customerId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface CalculatedQuotationItem {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
}

export interface CalculatedQuotationTotals {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  items: CalculatedQuotationItem[];
}
