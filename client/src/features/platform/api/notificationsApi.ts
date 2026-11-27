import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  PlatformListMeta,
  PlatformListResponse,
  PlatformNotification,
} from '../types/platform.types';

interface ApiListRawResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T[];
  meta: PlatformListMeta;
}

export const notificationsApi = {
  list: async (params?: {
    isRead?: boolean;
    page?: number;
    limit?: number;
  }): Promise<PlatformListResponse<PlatformNotification>> => {
    const response = await apiClient.get<ApiListRawResponse<PlatformNotification>>(
      '/platform/notifications',
      { params }
    );
    return {
      items: response.data.data || [],
      meta: response.data.meta || { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
  },

  getUnreadCount: async (): Promise<number> => {
    const response = await apiClient.get<ApiResponse<{ unreadCount: number }>>(
      '/platform/notifications/unread-count'
    );
    return response.data.data?.unreadCount ?? 0;
  },

  markAsRead: async (id: string): Promise<boolean> => {
    const response = await apiClient.patch<ApiResponse<{ success: boolean }>>(
      `/platform/notifications/${id}/read`
    );
    return response.data.data?.success ?? true;
  },

  markAllAsRead: async (): Promise<number> => {
    const response = await apiClient.patch<ApiResponse<{ updatedCount: number }>>(
      '/platform/notifications/read-all'
    );
    return response.data.data?.updatedCount ?? 0;
  },
};
