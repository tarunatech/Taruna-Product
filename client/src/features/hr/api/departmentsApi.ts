import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  Department,
  CreateDepartmentInput,
  UpdateDepartmentInput,
  HrPaginatedResult,
} from '../types/hr.types';

export const departmentsApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    parentId?: string;
  }): Promise<HrPaginatedResult<Department>> => {
    const response = await apiClient.get<ApiResponse<HrPaginatedResult<Department>>>(
      '/hr/departments',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<Department> => {
    const response = await apiClient.get<ApiResponse<Department>>(`/hr/departments/${id}`);
    return response.data.data;
  },

  create: async (input: CreateDepartmentInput): Promise<Department> => {
    const response = await apiClient.post<ApiResponse<Department>>('/hr/departments', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateDepartmentInput): Promise<Department> => {
    const response = await apiClient.put<ApiResponse<Department>>(`/hr/departments/${id}`, input);
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/hr/departments/${id}`);
  },
};
