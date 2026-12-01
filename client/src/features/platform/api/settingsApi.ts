import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import { PlatformSettingsMap, UpdateSettingInput } from '../types/platform.types';

export const settingsApi = {
  getAll: async (module?: string): Promise<PlatformSettingsMap> => {
    const response = await apiClient.get<ApiResponse<PlatformSettingsMap>>('/platform/settings', {
      params: module ? { module } : undefined,
    });
    return response.data.data || {};
  },

  getByKey: async (key: string): Promise<{ key: string; value: unknown }> => {
    const response = await apiClient.get<ApiResponse<{ key: string; value: unknown }>>(
      `/platform/settings/${encodeURIComponent(key)}`
    );
    return response.data.data;
  },

  set: async ({ key, module, value }: UpdateSettingInput): Promise<{ key: string; value: unknown }> => {
    const response = await apiClient.put<ApiResponse<{ key: string; value: unknown }>>(
      `/platform/settings/${encodeURIComponent(key)}`,
      { module, value }
    );
    return response.data.data;
  },
};
