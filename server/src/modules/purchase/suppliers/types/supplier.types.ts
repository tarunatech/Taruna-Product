export type SupplierStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export interface SupplierFilterOptions {
  status?: SupplierStatus;
  search?: string;
  city?: string;
  country?: string;
  page?: number;
  limit?: number;
}
