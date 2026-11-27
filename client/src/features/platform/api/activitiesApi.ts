import { apiClient } from '@/app/api/apiClient';
import {
  PlatformActivity,
  PlatformActivityQuery,
  PlatformListMeta,
  PlatformListResponse,
} from '../types/platform.types';

interface ApiListRawResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T[];
  meta: PlatformListMeta;
}

export const activitiesApi = {
  list: async (params?: PlatformActivityQuery): Promise<PlatformListResponse<PlatformActivity>> => {
    const response = await apiClient.get<ApiListRawResponse<PlatformActivity>>(
      '/platform/activities',
      { params }
    );
    return {
      items: response.data.data || [],
      meta: response.data.meta || { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
  },
};
