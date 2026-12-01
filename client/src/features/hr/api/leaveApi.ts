import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  CreateLeaveInput,
  UpdateLeaveInput,
  HrPaginatedResult,
} from '../types/hr.types';

export const leaveApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    employeeId?: string;
    status?: LeaveStatus;
    leaveType?: LeaveType;
    startDate?: string;
    endDate?: string;
  }): Promise<HrPaginatedResult<LeaveRequest>> => {
    const response = await apiClient.get<ApiResponse<HrPaginatedResult<LeaveRequest>>>(
      '/hr/leave',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<LeaveRequest> => {
    const response = await apiClient.get<ApiResponse<LeaveRequest>>(`/hr/leave/${id}`);
    return response.data.data;
  },

  create: async (input: CreateLeaveInput): Promise<LeaveRequest> => {
    const response = await apiClient.post<ApiResponse<LeaveRequest>>('/hr/leave', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateLeaveInput): Promise<LeaveRequest> => {
    const response = await apiClient.put<ApiResponse<LeaveRequest>>(`/hr/leave/${id}`, input);
    return response.data.data;
  },

  updateStatus: async (id: string, status: LeaveStatus): Promise<LeaveRequest> => {
    const response = await apiClient.patch<ApiResponse<LeaveRequest>>(
      `/hr/leave/${id}/status`,
      { status }
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/hr/leave/${id}`);
  },
};
