import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  HrExpense,
  HrExpenseStatus,
  CreateHrExpenseInput,
  UpdateHrExpenseInput,
  HrPaginatedResult,
} from '../types/hr.types';

export const expensesApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    employeeId?: string;
    status?: HrExpenseStatus;
    category?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<HrPaginatedResult<HrExpense>> => {
    const response = await apiClient.get<ApiResponse<HrPaginatedResult<HrExpense>>>(
      '/hr/expenses',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<HrExpense> => {
    const response = await apiClient.get<ApiResponse<HrExpense>>(`/hr/expenses/${id}`);
    return response.data.data;
  },

  create: async (input: CreateHrExpenseInput): Promise<HrExpense> => {
    const response = await apiClient.post<ApiResponse<HrExpense>>('/hr/expenses', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateHrExpenseInput): Promise<HrExpense> => {
    const response = await apiClient.put<ApiResponse<HrExpense>>(`/hr/expenses/${id}`, input);
    return response.data.data;
  },

  updateStatus: async (id: string, status: HrExpenseStatus): Promise<HrExpense> => {
    const response = await apiClient.patch<ApiResponse<HrExpense>>(
      `/hr/expenses/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/hr/expenses/${id}`);
  },
};
