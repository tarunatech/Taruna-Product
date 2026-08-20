import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import { CreateFeatureInput, FeatureItem, UpdateFeatureInput } from '../types/featureTypes';

export const featureApi = {
  getAll: async (params?: { page?: number; limit?: number; search?: string }): Promise<PaginatedResult<FeatureItem>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<FeatureItem>>>('/features', { params });
    return response.data.data;
  },

  getById: async (id: string): Promise<FeatureItem> => {
    const response = await apiClient.get<ApiResponse<FeatureItem>>(`/features/${id}`);
    return response.data.data;
  },

  create: async (input: CreateFeatureInput): Promise<FeatureItem> => {
    const response = await apiClient.post<ApiResponse<FeatureItem>>('/features', input);
    return response.data.data;
  },

  update: async ({ id, ...input }: UpdateFeatureInput): Promise<FeatureItem> => {
    const response = await apiClient.put<ApiResponse<FeatureItem>>(`/features/${id}`, input);
    return response.data.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/features/${id}`);
  },
};
