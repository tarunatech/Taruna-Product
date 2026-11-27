import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  Payment,
  PaymentListItem,
  PaymentMethod,
  PaymentStatus,
  CreatePaymentInput,
  UpdatePaymentStatusInput,
} from '../types/sales.types';

export const paymentsApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    invoiceId?: string;
    customerId?: string;
    paymentMethod?: PaymentMethod;
    status?: PaymentStatus;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PaginatedResult<PaymentListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<PaymentListItem>>>(
      '/sales/payments',
      { params }
    );
    return response.data.data;
  },

  getByInvoice: async (invoiceId: string): Promise<PaymentListItem[]> => {
    const response = await apiClient.get<ApiResponse<PaymentListItem[]>>(
      `/sales/payments/invoice/${invoiceId}`
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<Payment> => {
    const response = await apiClient.get<ApiResponse<Payment>>(`/sales/payments/${id}`);
    return response.data.data;
  },

  create: async (input: CreatePaymentInput): Promise<Payment> => {
    const response = await apiClient.post<ApiResponse<Payment>>('/sales/payments', input);
    return response.data.data;
  },

  voidOrRefund: async (id: string, input: UpdatePaymentStatusInput): Promise<Payment> => {
    const response = await apiClient.patch<ApiResponse<Payment>>(
      `/sales/payments/${id}/status`,
      input
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/sales/payments/${id}`);
  },
};
