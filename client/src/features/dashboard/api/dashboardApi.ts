import { apiClient } from '@/app/api/apiClient';
import type { ApiResponse } from '@/types/common';
import type { TenantDashboardSummaryDto } from '../types/dashboard.types';

export const dashboardApi = {
  getSummary: async (): Promise<TenantDashboardSummaryDto> => {
    const response = await apiClient.get<ApiResponse<TenantDashboardSummaryDto>>(
      '/dashboard/summary'
    );
    return response.data.data;
  },
};
