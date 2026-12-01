import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  PurchaseRequestListItem,
  PurchaseRequestDetail,
  PurchaseRequestStatus,
  CreatePurchaseRequestInput,
  UpdatePurchaseRequestInput,
} from '../types/purchase.types';

export const purchaseRequestsApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: PurchaseRequestStatus;
    supplierId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PaginatedResult<PurchaseRequestListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<PurchaseRequestListItem>>>(
      '/purchase/requests',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<PurchaseRequestDetail> => {
    const response = await apiClient.get<ApiResponse<PurchaseRequestDetail>>(
      `/purchase/requests/${id}`
    );
    return response.data.data;
  },

  create: async (input: CreatePurchaseRequestInput): Promise<PurchaseRequestDetail> => {
    const response = await apiClient.post<ApiResponse<PurchaseRequestDetail>>(
      '/purchase/requests',
      input
    );
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdatePurchaseRequestInput): Promise<PurchaseRequestDetail> => {
    const response = await apiClient.put<ApiResponse<PurchaseRequestDetail>>(
      `/purchase/requests/${id}`,
      input
    );
    return response.data.data;
  },

  updateStatus: async (
    id: string,
    status: PurchaseRequestStatus
  ): Promise<PurchaseRequestDetail> => {
    const response = await apiClient.patch<ApiResponse<PurchaseRequestDetail>>(
      `/purchase/requests/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/purchase/requests/${id}`);
  },
};
