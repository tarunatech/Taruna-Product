import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  Employee,
  EmployeeStatus,
  EmploymentType,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  HrPaginatedResult,
} from '../types/hr.types';

export const employeesApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: EmployeeStatus;
    departmentId?: string;
    employmentType?: EmploymentType;
  }): Promise<HrPaginatedResult<Employee>> => {
    const response = await apiClient.get<ApiResponse<HrPaginatedResult<Employee>>>(
      '/hr/employees',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<Employee> => {
    const response = await apiClient.get<ApiResponse<Employee>>(`/hr/employees/${id}`);
    return response.data.data;
  },

  create: async (input: CreateEmployeeInput): Promise<Employee> => {
    const response = await apiClient.post<ApiResponse<Employee>>('/hr/employees', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateEmployeeInput): Promise<Employee> => {
    const response = await apiClient.put<ApiResponse<Employee>>(`/hr/employees/${id}`, input);
    return response.data.data;
  },

  updateStatus: async (id: string, status: EmployeeStatus): Promise<Employee> => {
    const response = await apiClient.patch<ApiResponse<Employee>>(
      `/hr/employees/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/hr/employees/${id}`);
  },
};
