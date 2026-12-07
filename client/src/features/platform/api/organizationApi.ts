import { apiClient } from '@/app/api/apiClient';
import type { ApiListResponse, ApiResponse } from '@/types/common';
import type {
  CreateOrganizationInput,
  DiscoverableUserOrganization,
  MemberWorkspaceEntitlementsDto,
  Organization,
  TenantSubscriptionHistoryItemDto,
  TenantSubscriptionHistoryQuery,
  TenantSubscriptionHistoryResult,
  TenantSubscriptionSummaryDto,
  UserOrganization,
} from '../types/platform.types';
import { buildTenantSubscriptionHistoryParams } from '../utils/tenantSubscriptionHelpers';

export const organizationApi = {
  list: async (): Promise<UserOrganization[]> => {
    const response = await apiClient.get<ApiResponse<UserOrganization[]>>('/organizations');
    return response.data.data;
  },

  listDiscoverable: async (): Promise<DiscoverableUserOrganization[]> => {
    const response = await apiClient.get<ApiResponse<DiscoverableUserOrganization[]>>(
      '/organizations',
      {
        params: { includeSuspended: 'true' },
      }
    );
    return response.data.data || [];
  },

  getSubscriptionSummary: async (
    organizationId: string
  ): Promise<TenantSubscriptionSummaryDto> => {
    const response = await apiClient.get<ApiResponse<TenantSubscriptionSummaryDto>>(
      `/organizations/${organizationId}/subscription`
    );
    return response.data.data;
  },

  getSubscriptionHistory: async (
    organizationId: string,
    query: TenantSubscriptionHistoryQuery = {}
  ): Promise<TenantSubscriptionHistoryResult> => {
    const params = buildTenantSubscriptionHistoryParams(query);
    const response = await apiClient.get<ApiListResponse<TenantSubscriptionHistoryItemDto>>(
      `/organizations/${organizationId}/subscription/history`,
      { params }
    );

    const items = response.data.data || [];
    return {
      items,
      meta: response.data.meta || {
        page: params.page,
        limit: params.limit,
        total: items.length,
        totalPages: 1,
      },
    };
  },

  create: async (input: CreateOrganizationInput): Promise<Organization> => {
    const response = await apiClient.post<ApiResponse<Organization>>('/organizations', input);
    return response.data.data;
  },

  getCurrent: async (): Promise<Organization> => {
    const response = await apiClient.get<
      ApiResponse<Organization | { organization: Organization }>
    >('/organizations/current');
    const payload = response.data.data;
    return payload && typeof payload === 'object' && 'organization' in payload
      ? payload.organization
      : payload;
  },

  getById: async (id: string): Promise<Organization> => {
    const response = await apiClient.get<ApiResponse<Organization>>(`/organizations/${id}`);
    return response.data.data;
  },

  getMyEntitlements: async (): Promise<MemberWorkspaceEntitlementsDto> => {
    const response = await apiClient.get<ApiResponse<MemberWorkspaceEntitlementsDto>>('/me/entitlements');
    return response.data.data;
  },
};
