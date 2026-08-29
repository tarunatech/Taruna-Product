export type SupplierBillStatus = 'DRAFT' | 'RECEIVED' | 'PAID' | 'OVERDUE' | 'CANCELLED';
export type SupplierBillPaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE' | 'UPI';

export interface SupplierBillFilterOptions {
  status?: SupplierBillStatus;
  supplierId?: string;
  purchaseOrderId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface CalculatedBillItem {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
}

export interface CalculatedBillTotals {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  amountDue: number;
  items: CalculatedBillItem[];
}
