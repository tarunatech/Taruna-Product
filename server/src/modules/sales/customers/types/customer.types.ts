export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export interface CustomerFilterOptions {
  status?: CustomerStatus;
  search?: string;
  city?: string;
  country?: string;
  page?: number;
  limit?: number;
}
