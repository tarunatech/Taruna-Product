import { CustomerStatus } from '../../../../database/schema';

export interface CRMCustomerFilterQuery {
  search?: string;
  status?: CustomerStatus;
  page?: number;
  limit?: number;
}
