import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  Supplier,
  SupplierStatus,
  CreateSupplierInput,
  UpdateSupplierInput,
} from '../types/purchase.types';

export const suppliersApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: SupplierStatus;
    city?: string;
    country?: string;
  }): Promise<PaginatedResult<Supplier>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<Supplier>>>(
      '/purchase/suppliers',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<Supplier> => {
    const response = await apiClient.get<ApiResponse<Supplier>>(`/purchase/suppliers/${id}`);
    return response.data.data;
  },

  create: async (input: CreateSupplierInput): Promise<Supplier> => {
    const response = await apiClient.post<ApiResponse<Supplier>>('/purchase/suppliers', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateSupplierInput): Promise<Supplier> => {
    const response = await apiClient.put<ApiResponse<Supplier>>(
      `/purchase/suppliers/${id}`,
      input
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/purchase/suppliers/${id}`);
  },
};
