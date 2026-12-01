import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  SalesOrder,
  SalesOrderListItem,
  SalesOrderStatus,
  CreateSalesOrderInput,
  CreateOrderFromQuotationInput,
  UpdateSalesOrderInput,
} from '../types/sales.types';

export const ordersApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: SalesOrderStatus;
    customerId?: string;
    quotationId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PaginatedResult<SalesOrderListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<SalesOrderListItem>>>(
      '/sales/orders',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<SalesOrder> => {
    const response = await apiClient.get<ApiResponse<SalesOrder>>(`/sales/orders/${id}`);
    return response.data.data;
  },

  createFromQuotation: async (input: CreateOrderFromQuotationInput): Promise<SalesOrder> => {
    const response = await apiClient.post<ApiResponse<SalesOrder>>(
      '/sales/orders/from-quotation',
      input
    );
    return response.data.data;
  },

  create: async (input: CreateSalesOrderInput): Promise<SalesOrder> => {
    const response = await apiClient.post<ApiResponse<SalesOrder>>('/sales/orders', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateSalesOrderInput): Promise<SalesOrder> => {
    const response = await apiClient.put<ApiResponse<SalesOrder>>(`/sales/orders/${id}`, input);
    return response.data.data;
  },

  updateStatus: async (id: string, status: SalesOrderStatus): Promise<SalesOrder> => {
    const response = await apiClient.patch<ApiResponse<SalesOrder>>(
      `/sales/orders/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/sales/orders/${id}`);
  },
};
