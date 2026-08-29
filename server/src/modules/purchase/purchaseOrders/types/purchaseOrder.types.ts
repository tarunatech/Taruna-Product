export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'SENT'
  | 'ACKNOWLEDGED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CANCELLED';

export interface PurchaseOrderFilterOptions {
  status?: PurchaseOrderStatus;
  supplierId?: string;
  purchaseRequestId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface CalculatedPOItem {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
}

export interface CalculatedPOTotals {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  items: CalculatedPOItem[];
}
