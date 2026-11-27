import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import { PlatformModuleInfo } from '../types/platform.types';

export const platformModulesApi = {
  list: async (): Promise<PlatformModuleInfo[]> => {
    const response = await apiClient.get<ApiResponse<PlatformModuleInfo[]>>('/platform/modules');
    return response.data.data || [];
  },

  getById: async (id: string): Promise<PlatformModuleInfo> => {
    const response = await apiClient.get<ApiResponse<PlatformModuleInfo>>(
      `/platform/modules/${id}`
    );
    return response.data.data;
  },
};
