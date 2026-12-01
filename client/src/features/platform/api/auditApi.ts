import { apiClient } from '@/app/api/apiClient';
import {
  AuditLog,
  AuditLogQuery,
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

export const auditApi = {
  list: async (params?: AuditLogQuery): Promise<PlatformListResponse<AuditLog>> => {
    const response = await apiClient.get<ApiListRawResponse<AuditLog>>('/platform/audit-logs', {
      params,
    });
    return {
      items: response.data.data || [],
      meta: response.data.meta || { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
  },
};
