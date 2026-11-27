import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  CreateOrganizationInput,
  Organization,
  UserOrganization,
} from '../types/platform.types';

export const organizationApi = {
  list: async (): Promise<UserOrganization[]> => {
    const response = await apiClient.get<ApiResponse<UserOrganization[]>>('/organizations');
    return response.data.data;
  },

  create: async (input: CreateOrganizationInput): Promise<Organization> => {
    const response = await apiClient.post<ApiResponse<Organization>>('/organizations', input);
    return response.data.data;
  },

  getCurrent: async (): Promise<Organization> => {
    const response = await apiClient.get<ApiResponse<Organization>>('/organizations/current');
    return response.data.data;
  },

  getById: async (id: string): Promise<Organization> => {
    const response = await apiClient.get<ApiResponse<Organization>>(`/organizations/${id}`);
    return response.data.data;
  },
};
