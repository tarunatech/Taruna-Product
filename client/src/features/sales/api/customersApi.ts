import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  Customer,
  CustomerStatus,
  CreateCustomerInput,
  UpdateCustomerInput,
} from '../types/sales.types';

export const customersApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: CustomerStatus;
    city?: string;
    country?: string;
  }): Promise<PaginatedResult<Customer>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<Customer>>>('/sales/customers', {
      params,
    });
    return response.data.data;
  },

  getById: async (id: string): Promise<Customer> => {
    const response = await apiClient.get<ApiResponse<Customer>>(`/sales/customers/${id}`);
    return response.data.data;
  },

  create: async (input: CreateCustomerInput): Promise<Customer> => {
    const response = await apiClient.post<ApiResponse<Customer>>('/sales/customers', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateCustomerInput): Promise<Customer> => {
    const response = await apiClient.put<ApiResponse<Customer>>(`/sales/customers/${id}`, input);
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/sales/customers/${id}`);
  },
};
