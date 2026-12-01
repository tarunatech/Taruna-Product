import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  Invoice,
  InvoiceListItem,
  InvoiceStatus,
  CreateInvoiceInput,
  CreateInvoiceFromOrderInput,
  UpdateInvoiceInput,
  RecordInvoicePaymentInput,
} from '../types/sales.types';

export const invoicesApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: InvoiceStatus;
    customerId?: string;
    salesOrderId?: string;
    dateFrom?: string;
    dateTo?: string;
    overdue?: boolean;
  }): Promise<PaginatedResult<InvoiceListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<InvoiceListItem>>>(
      '/sales/invoices',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<Invoice> => {
    const response = await apiClient.get<ApiResponse<Invoice>>(`/sales/invoices/${id}`);
    return response.data.data;
  },

  createFromSalesOrder: async (input: CreateInvoiceFromOrderInput): Promise<Invoice> => {
    const response = await apiClient.post<ApiResponse<Invoice>>(
      '/sales/invoices/from-sales-order',
      input
    );
    return response.data.data;
  },

  create: async (input: CreateInvoiceInput): Promise<Invoice> => {
    const response = await apiClient.post<ApiResponse<Invoice>>('/sales/invoices', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateInvoiceInput): Promise<Invoice> => {
    const response = await apiClient.put<ApiResponse<Invoice>>(`/sales/invoices/${id}`, input);
    return response.data.data;
  },

  updateStatus: async (id: string, status: InvoiceStatus): Promise<Invoice> => {
    const response = await apiClient.patch<ApiResponse<Invoice>>(
      `/sales/invoices/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  recordPayment: async (id: string, input: RecordInvoicePaymentInput): Promise<Invoice> => {
    const response = await apiClient.patch<ApiResponse<Invoice>>(
      `/sales/invoices/${id}/payment`,
      input
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/sales/invoices/${id}`);
  },
};
