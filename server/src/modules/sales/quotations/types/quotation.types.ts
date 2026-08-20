export type QuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

export interface QuotationFilterOptions {
  status?: QuotationStatus;
  customerId?: string;
  search?: string;
  page?: number;
  limit?: number;
}
