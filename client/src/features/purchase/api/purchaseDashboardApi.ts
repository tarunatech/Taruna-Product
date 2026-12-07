import { apiClient } from '@/app/api/apiClient';
import type { ApiResponse } from '@/types/common';
import type { PurchaseDashboardSummaryDto } from '../types/purchase.types';

export const purchaseDashboardApi = {
  getSummary: async (): Promise<PurchaseDashboardSummaryDto> => {
    const response = await apiClient.get<ApiResponse<PurchaseDashboardSummaryDto>>(
      '/purchase/dashboard/summary'
    );
    return response.data.data;
  },
};
