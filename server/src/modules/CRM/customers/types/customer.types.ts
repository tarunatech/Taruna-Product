import { CustomerStatus } from '../../../../database/schema/customers';

export interface CRMCustomerFilterQuery {
  search?: string;
  status?: CustomerStatus;
  page?: number;
  limit?: number;
}
