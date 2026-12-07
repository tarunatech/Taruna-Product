import { apiClient } from '@/app/api/apiClient';
import type { ApiResponse } from '@/types/common';
import type { HrDashboardSummaryDto } from '../types/hr.types';

export const hrDashboardApi = {
  getSummary: async (): Promise<HrDashboardSummaryDto> => {
    const response = await apiClient.get<ApiResponse<HrDashboardSummaryDto>>(
      '/hr/dashboard/summary'
    );
    return response.data.data;
  },
};
