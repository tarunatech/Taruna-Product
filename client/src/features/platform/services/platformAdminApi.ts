import { apiClient } from '../../../app/api/apiClient';
import type { ApiListResponse, ApiResponse } from '@/types/common';
import {
  AdminEntitlementMutationResultDto,
  AdminOrgDetailDto,
  AdminOrganizationSubscriptionsData,
  AdminOrganizationSubscriptionsQuery,
  AdminOrganizationSubscriptionsResult,
  AdminPlanDto,
  AdminPlanListResult,
  AdminSubscriptionMutationResultDto,
  AssignPlanInput,
  CreateAdminPlanInput,
  GlobalAuditLogItemDto,
  GlobalAuditLogListResult,
  GlobalAuditPreviewItemDto,
  GlobalPlatformOverview,
  ListAdminPlansQuery,
  ListGlobalAuditLogsQuery,
  OrganizationSubscriptionReasonActionInput,
  OverrideOrganizationEntitlementInput,
  PlatformOrganizationListItem,
  PlatformOrganizationListQuery,
  PlatformOrganizationListResult,
  PlatformOrganizationStatusResult,
  RenewSubscriptionInput,
  ResetOrganizationEntitlementInput,
  TogglePlanStatusInput,
  UpdateAdminPlanInput,
  UpdatePlatformOrganizationStatusInput,
} from '../types/platformAdmin.types';
import { buildAuditLogsQueryParams } from '../utils/auditLogHelpers';
import {
  buildOverrideEntitlementPayload,
  buildResetEntitlementPayload,
} from '../utils/entitlementAdminHelpers';
import {
  adaptOrganizationSubscriptionsResponse,
  buildAssignPlanPayload,
  buildPlansQueryParams,
  buildReasonActionPayload,
  buildRenewSubscriptionPayload,
} from '../utils/subscriptionLifecycleHelpers';

export const platformAdminApi = {
  getOverview: async (): Promise<GlobalPlatformOverview> => {
    const response = await apiClient.get<ApiResponse<GlobalPlatformOverview>>(
      '/platform/admin/overview'
    );
    return response.data.data;
  },

  getOrganizations: async (
    query: PlatformOrganizationListQuery = {}
  ): Promise<PlatformOrganizationListResult> => {
    const params: Record<string, string | number> = {
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    };

    const trimmedSearch = query.search?.trim();
    if (trimmedSearch) {
      params.search = trimmedSearch;
    }

    if (query.status) {
      params.status = query.status;
    }

    const response = await apiClient.get<ApiListResponse<PlatformOrganizationListItem>>(
      '/platform/admin/organizations',
      { params }
    );

    const items = response.data.data || [];
    const fallbackMeta = {
      page: Number(params.page),
      limit: Number(params.limit),
      total: items.length,
      totalPages: 1,
    };

    return {
      items,
      meta: response.data.meta || fallbackMeta,
    };
  },

  getOrganizationDetail: async (organizationId: string): Promise<AdminOrgDetailDto> => {
    const response = await apiClient.get<ApiResponse<AdminOrgDetailDto>>(
      `/platform/admin/organizations/${organizationId}`
    );
    return response.data.data;
  },

  updateOrganizationStatus: async (
    input: UpdatePlatformOrganizationStatusInput
  ): Promise<PlatformOrganizationStatusResult> => {
    const response = await apiClient.patch<ApiResponse<PlatformOrganizationStatusResult>>(
      `/platform/admin/organizations/${input.organizationId}/status`,
      {
        status: input.status,
        ...buildReasonActionPayload(input.reason),
      }
    );
    return response.data.data;
  },

  getOrganizationSubscriptions: async (
    organizationId: string,
    query: AdminOrganizationSubscriptionsQuery = {}
  ): Promise<AdminOrganizationSubscriptionsResult> => {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const response = await apiClient.get<ApiResponse<AdminOrganizationSubscriptionsData>>(
      `/platform/admin/organizations/${organizationId}/subscriptions`,
      { params: { page, limit } }
    );

    return adaptOrganizationSubscriptionsResponse(
      {
        data: response.data.data,
        meta: response.data.meta,
      },
      page,
      limit
    );
  },

  listPlans: async (query: ListAdminPlansQuery = {}): Promise<AdminPlanListResult> => {
    const params = buildPlansQueryParams(query);
    const response = await apiClient.get<ApiListResponse<AdminPlanDto>>('/platform/admin/plans', {
      params,
    });

    const items = response.data.data || [];
    return {
      items,
      meta: response.data.meta || {
        page: Number(params.page),
        limit: Number(params.limit),
        total: items.length,
        totalPages: 1,
      },
    };
  },

  getPlanById: async (planId: string): Promise<AdminPlanDto> => {
    const response = await apiClient.get<ApiResponse<AdminPlanDto>>(
      `/platform/admin/plans/${planId}`
    );
    return response.data.data;
  },

  createPlan: async (input: CreateAdminPlanInput): Promise<AdminPlanDto> => {
    const response = await apiClient.post<ApiResponse<AdminPlanDto>>(
      '/platform/admin/plans',
      input
    );
    return response.data.data;
  },

  updatePlan: async ({ planId, payload }: UpdateAdminPlanInput): Promise<AdminPlanDto> => {
    const response = await apiClient.patch<ApiResponse<AdminPlanDto>>(
      `/platform/admin/plans/${planId}`,
      payload
    );
    return response.data.data;
  },

  activatePlan: async ({ planId, reason }: TogglePlanStatusInput): Promise<AdminPlanDto> => {
    const response = await apiClient.post<ApiResponse<AdminPlanDto>>(
      `/platform/admin/plans/${planId}/activate`,
      buildReasonActionPayload(reason)
    );
    return response.data.data;
  },

  deactivatePlan: async ({ planId, reason }: TogglePlanStatusInput): Promise<AdminPlanDto> => {
    const response = await apiClient.post<ApiResponse<AdminPlanDto>>(
      `/platform/admin/plans/${planId}/deactivate`,
      buildReasonActionPayload(reason)
    );
    return response.data.data;
  },

  listAuditLogsPreview: async (limit = 6): Promise<GlobalAuditPreviewItemDto[]> => {
    const response = await apiClient.get<ApiResponse<GlobalAuditPreviewItemDto[]>>(
      '/platform/admin/audit-logs/preview',
      { params: { limit } }
    );
    return response.data.data || [];
  },

  listAuditLogs: async (
    query: ListGlobalAuditLogsQuery = {}
  ): Promise<GlobalAuditLogListResult> => {
    const params = buildAuditLogsQueryParams(query);
    const response = await apiClient.get<ApiListResponse<GlobalAuditLogItemDto>>(
      '/platform/admin/audit-logs',
      { params }
    );

    const items = response.data.data || [];
    return {
      items,
      meta: response.data.meta || {
        page: Number(params.page),
        limit: Number(params.limit),
        total: items.length,
        totalPages: 1,
      },
    };
  },

  assignPlan: async (
    input: AssignPlanInput
  ): Promise<AdminSubscriptionMutationResultDto> => {
    const response = await apiClient.post<ApiResponse<AdminSubscriptionMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/subscription/assign-plan`,
      buildAssignPlanPayload(input)
    );
    return response.data.data;
  },

  renewSubscription: async (
    input: RenewSubscriptionInput
  ): Promise<AdminSubscriptionMutationResultDto> => {
    const response = await apiClient.post<ApiResponse<AdminSubscriptionMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/subscription/renew`,
      buildRenewSubscriptionPayload(input)
    );
    return response.data.data;
  },

  cancelSubscription: async (
    input: OrganizationSubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> => {
    const response = await apiClient.post<ApiResponse<AdminSubscriptionMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/subscription/cancel`,
      buildReasonActionPayload(input.reason)
    );
    return response.data.data;
  },

  scheduleSubscriptionCancellation: async (
    input: OrganizationSubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> => {
    const response = await apiClient.post<ApiResponse<AdminSubscriptionMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/subscription/schedule-cancel`,
      buildReasonActionPayload(input.reason)
    );
    return response.data.data;
  },

  suspendSubscription: async (
    input: OrganizationSubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> => {
    const response = await apiClient.post<ApiResponse<AdminSubscriptionMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/subscription/suspend`,
      buildReasonActionPayload(input.reason)
    );
    return response.data.data;
  },

  restoreSubscription: async (
    input: OrganizationSubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> => {
    const response = await apiClient.post<ApiResponse<AdminSubscriptionMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/subscription/restore`,
      buildReasonActionPayload(input.reason)
    );
    return response.data.data;
  },

  overrideOrganizationEntitlement: async (
    input: OverrideOrganizationEntitlementInput
  ): Promise<AdminEntitlementMutationResultDto> => {
    const response = await apiClient.patch<ApiResponse<AdminEntitlementMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/entitlements`,
      buildOverrideEntitlementPayload(input)
    );
    return response.data.data;
  },

  resetOrganizationEntitlement: async (
    input: ResetOrganizationEntitlementInput
  ): Promise<AdminEntitlementMutationResultDto> => {
    const response = await apiClient.post<ApiResponse<AdminEntitlementMutationResultDto>>(
      `/platform/admin/organizations/${input.organizationId}/entitlements/reset`,
      buildResetEntitlementPayload(input)
    );
    return response.data.data;
  },
};
