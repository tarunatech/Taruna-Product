export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE' | 'UPI';

export type PaymentStatus = 'COMPLETED' | 'FAILED' | 'REFUNDED' | 'VOIDED';

export interface PaymentFilterOptions {
  invoiceId?: string;
  customerId?: string;
  paymentMethod?: PaymentMethod;
  status?: PaymentStatus;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}
