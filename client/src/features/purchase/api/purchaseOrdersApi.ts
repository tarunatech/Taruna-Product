import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  PurchaseOrderListItem,
  PurchaseOrderDetail,
  PurchaseOrderStatus,
  CreatePurchaseOrderInput,
  UpdatePurchaseOrderInput,
} from '../types/purchase.types';

export const purchaseOrdersApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: PurchaseOrderStatus;
    supplierId?: string;
    purchaseRequestId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PaginatedResult<PurchaseOrderListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<PurchaseOrderListItem>>>(
      '/purchase/orders',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<PurchaseOrderDetail> => {
    const response = await apiClient.get<ApiResponse<PurchaseOrderDetail>>(
      `/purchase/orders/${id}`
    );
    return response.data.data;
  },

  create: async (input: CreatePurchaseOrderInput): Promise<PurchaseOrderDetail> => {
    const response = await apiClient.post<ApiResponse<PurchaseOrderDetail>>(
      '/purchase/orders',
      input
    );
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdatePurchaseOrderInput): Promise<PurchaseOrderDetail> => {
    const response = await apiClient.put<ApiResponse<PurchaseOrderDetail>>(
      `/purchase/orders/${id}`,
      input
    );
    return response.data.data;
  },

  updateStatus: async (id: string, status: PurchaseOrderStatus): Promise<PurchaseOrderDetail> => {
    const response = await apiClient.patch<ApiResponse<PurchaseOrderDetail>>(
      `/purchase/orders/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/purchase/orders/${id}`);
  },
};
