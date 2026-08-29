export type PurchaseRequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'CONVERTED'
  | 'CANCELLED';

export interface PurchaseRequestFilterOptions {
  status?: PurchaseRequestStatus;
  supplierId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface CalculatedPRItem {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
}

export interface CalculatedPRTotals {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  items: CalculatedPRItem[];
}
