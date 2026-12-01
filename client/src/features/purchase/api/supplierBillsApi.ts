import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  SupplierBillListItem,
  SupplierBillDetail,
  SupplierBillStatus,
  CreateSupplierBillInput,
  UpdateSupplierBillInput,
  RecordBillPaymentInput,
} from '../types/purchase.types';

export const supplierBillsApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: SupplierBillStatus;
    supplierId?: string;
    purchaseOrderId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PaginatedResult<SupplierBillListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<SupplierBillListItem>>>(
      '/purchase/bills',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<SupplierBillDetail> => {
    const response = await apiClient.get<ApiResponse<SupplierBillDetail>>(`/purchase/bills/${id}`);
    return response.data.data;
  },

  create: async (input: CreateSupplierBillInput): Promise<SupplierBillDetail> => {
    const response = await apiClient.post<ApiResponse<SupplierBillDetail>>(
      '/purchase/bills',
      input
    );
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateSupplierBillInput): Promise<SupplierBillDetail> => {
    const response = await apiClient.put<ApiResponse<SupplierBillDetail>>(
      `/purchase/bills/${id}`,
      input
    );
    return response.data.data;
  },

  updateStatus: async (id: string, status: SupplierBillStatus): Promise<SupplierBillDetail> => {
    const response = await apiClient.patch<ApiResponse<SupplierBillDetail>>(
      `/purchase/bills/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  recordPayment: async ({ id, ...input }: RecordBillPaymentInput): Promise<SupplierBillDetail> => {
    const response = await apiClient.post<ApiResponse<SupplierBillDetail>>(
      `/purchase/bills/${id}/payment`,
      input
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/purchase/bills/${id}`);
  },
};
