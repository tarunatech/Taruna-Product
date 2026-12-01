import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  ReceiptListItem,
  ReceiptDetail,
  ReceiptStatus,
  CreateReceiptInput,
  UpdateReceiptInput,
} from '../types/purchase.types';

export const receiptsApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: ReceiptStatus;
    supplierId?: string;
    purchaseOrderId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PaginatedResult<ReceiptListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<ReceiptListItem>>>(
      '/purchase/receipts',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<ReceiptDetail> => {
    const response = await apiClient.get<ApiResponse<ReceiptDetail>>(`/purchase/receipts/${id}`);
    return response.data.data;
  },

  create: async (input: CreateReceiptInput): Promise<ReceiptDetail> => {
    const response = await apiClient.post<ApiResponse<ReceiptDetail>>('/purchase/receipts', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateReceiptInput): Promise<ReceiptDetail> => {
    const response = await apiClient.put<ApiResponse<ReceiptDetail>>(
      `/purchase/receipts/${id}`,
      input
    );
    return response.data.data;
  },

  updateStatus: async (id: string, status: ReceiptStatus): Promise<ReceiptDetail> => {
    const response = await apiClient.patch<ApiResponse<ReceiptDetail>>(
      `/purchase/receipts/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/purchase/receipts/${id}`);
  },
};
