export type ReceiptStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED';

export interface ReceiptFilterOptions {
  status?: ReceiptStatus;
  supplierId?: string;
  purchaseOrderId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}
