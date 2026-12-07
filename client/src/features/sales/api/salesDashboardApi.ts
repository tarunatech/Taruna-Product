import { apiClient } from '@/app/api/apiClient';
import type { ApiResponse } from '@/types/common';
import type { SalesDashboardSummaryDto } from '../types/sales.types';

export const salesDashboardApi = {
  getSummary: async (): Promise<SalesDashboardSummaryDto> => {
    const response = await apiClient.get<ApiResponse<SalesDashboardSummaryDto>>(
      '/sales/dashboard/summary'
    );
    return response.data.data;
  },
};
