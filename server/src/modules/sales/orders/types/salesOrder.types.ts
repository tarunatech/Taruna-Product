export type SalesOrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface SalesOrderFilterOptions {
  status?: SalesOrderStatus;
  customerId?: string;
  search?: string;
  page?: number;
  limit?: number;
}
