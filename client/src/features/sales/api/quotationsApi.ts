import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  Quotation,
  QuotationListItem,
  QuotationStatus,
  CreateQuotationInput,
  UpdateQuotationInput,
} from '../types/sales.types';

export const quotationsApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: QuotationStatus;
    customerId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<PaginatedResult<QuotationListItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<QuotationListItem>>>(
      '/sales/quotations',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<Quotation> => {
    const response = await apiClient.get<ApiResponse<Quotation>>(`/sales/quotations/${id}`);
    return response.data.data;
  },

  create: async (input: CreateQuotationInput): Promise<Quotation> => {
    const response = await apiClient.post<ApiResponse<Quotation>>('/sales/quotations', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateQuotationInput): Promise<Quotation> => {
    const response = await apiClient.put<ApiResponse<Quotation>>(`/sales/quotations/${id}`, input);
    return response.data.data;
  },

  updateStatus: async (id: string, status: QuotationStatus): Promise<Quotation> => {
    const response = await apiClient.patch<ApiResponse<Quotation>>(
      `/sales/quotations/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/sales/quotations/${id}`);
  },
};
