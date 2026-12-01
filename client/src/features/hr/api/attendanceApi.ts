import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  AttendanceRecord,
  AttendanceStatus,
  CreateAttendanceInput,
  UpdateAttendanceInput,
  HrPaginatedResult,
} from '../types/hr.types';

export const attendanceApi = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    employeeId?: string;
    status?: AttendanceStatus;
    startDate?: string;
    endDate?: string;
  }): Promise<HrPaginatedResult<AttendanceRecord>> => {
    const response = await apiClient.get<ApiResponse<HrPaginatedResult<AttendanceRecord>>>(
      '/hr/attendance',
      { params }
    );
    return response.data.data;
  },

  getById: async (id: string): Promise<AttendanceRecord> => {
    const response = await apiClient.get<ApiResponse<AttendanceRecord>>(`/hr/attendance/${id}`);
    return response.data.data;
  },

  create: async (input: CreateAttendanceInput): Promise<AttendanceRecord> => {
    const response = await apiClient.post<ApiResponse<AttendanceRecord>>('/hr/attendance', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateAttendanceInput): Promise<AttendanceRecord> => {
    const response = await apiClient.put<ApiResponse<AttendanceRecord>>(
      `/hr/attendance/${id}`,
      input
    );
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/hr/attendance/${id}`);
  },
};
