import {
  keepPreviousData,
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { platformAdminApi } from '../services/platformAdminApi';
import {
  AdminEntitlementMutationResultDto,
  AdminOrgDetailDto,
  AdminOrganizationSubscriptionsQuery,
  AdminOrganizationSubscriptionsResult,
  AdminPlanDto,
  AdminPlanListResult,
  AdminSubscriptionMutationResultDto,
  AssignPlanInput,
  CreateAdminPlanInput,
  GlobalAuditLogListResult,
  GlobalAuditPreviewItemDto,
  GlobalPlatformOverview,
  ListAdminPlansQuery,
  ListGlobalAuditLogsQuery,
  OrganizationSubscriptionReasonActionInput,
  OverrideOrganizationEntitlementInput,
  PlatformOrganizationListQuery,
  PlatformOrganizationListResult,
  PlatformOrganizationStatusResult,
  RenewSubscriptionInput,
  ResetOrganizationEntitlementInput,
  TogglePlanStatusInput,
  UpdateAdminPlanInput,
  UpdatePlatformOrganizationStatusInput,
} from '../types/platformAdmin.types';
import { platformAdminKeys } from '../utils/platformAdminKeys';
import { getEntitlementInvalidationKeys } from '../utils/entitlementAdminHelpers';
import { getPlanMutationInvalidationKeys } from '../utils/planAdminHelpers';
import { getInvalidationKeysForMutation } from '../utils/subscriptionLifecycleHelpers';

export { platformAdminKeys };

async function invalidateKeys(
  queryClient: QueryClient,
  keys: readonly (readonly unknown[])[]
): Promise<void> {
  await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

export const usePlatformOverview = () => {
  return useQuery<GlobalPlatformOverview>({
    queryKey: platformAdminKeys.overview(),
    queryFn: platformAdminApi.getOverview,
    staleTime: 30 * 1000,
    retry: false,
  });
};

export const usePlatformOrganizations = (query: PlatformOrganizationListQuery = {}) => {
  return useQuery<PlatformOrganizationListResult>({
    queryKey: platformAdminKeys.organizations(query),
    queryFn: () => platformAdminApi.getOrganizations(query),
    placeholderData: keepPreviousData,
    retry: false,
  });
};

export const usePlatformOrganizationDetail = (organizationId?: string) => {
  return useQuery<AdminOrgDetailDto>({
    queryKey: platformAdminKeys.organizationDetail(organizationId || ''),
    queryFn: () => platformAdminApi.getOrganizationDetail(organizationId!),
    enabled: Boolean(organizationId),
    retry: false,
  });
};

export const usePlatformOrganizationSubscriptions = (
  organizationId?: string,
  query: AdminOrganizationSubscriptionsQuery = {}
) => {
  return useQuery<AdminOrganizationSubscriptionsResult>({
    queryKey: platformAdminKeys.organizationSubscriptions(organizationId || '', query),
    queryFn: () => platformAdminApi.getOrganizationSubscriptions(organizationId!, query),
    enabled: Boolean(organizationId),
    placeholderData: keepPreviousData,
    retry: false,
  });
};

export const usePlatformPlans = (
  query: ListAdminPlansQuery = {},
  options: { enabled?: boolean } = {}
) => {
  return useQuery<AdminPlanListResult>({
    queryKey: platformAdminKeys.plans(query),
    queryFn: () => platformAdminApi.listPlans(query),
    enabled: options.enabled ?? true,
    retry: false,
  });
};

export const usePlatformPlanDetail = (
  planId: string | null | undefined,
  options: { enabled?: boolean } = {}
) => {
  return useQuery<AdminPlanDto>({
    queryKey: platformAdminKeys.planDetail(planId || ''),
    queryFn: () => platformAdminApi.getPlanById(planId!),
    enabled: Boolean(planId) && (options.enabled ?? true),
    retry: false,
  });
};

export const useCreatePlatformPlan = () => {
  const queryClient = useQueryClient();

  return useMutation<AdminPlanDto, unknown, CreateAdminPlanInput>({
    mutationFn: platformAdminApi.createPlan,
    onSuccess: async () => {
      await Promise.all([
        invalidateKeys(queryClient, getPlanMutationInvalidationKeys('createPlan')),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useUpdatePlatformPlan = () => {
  const queryClient = useQueryClient();

  return useMutation<AdminPlanDto, unknown, UpdateAdminPlanInput>({
    mutationFn: platformAdminApi.updatePlan,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getPlanMutationInvalidationKeys('updatePlan', variables.planId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useActivatePlatformPlan = () => {
  const queryClient = useQueryClient();

  return useMutation<AdminPlanDto, unknown, TogglePlanStatusInput>({
    mutationFn: platformAdminApi.activatePlan,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getPlanMutationInvalidationKeys('activatePlan', variables.planId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useDeactivatePlatformPlan = () => {
  const queryClient = useQueryClient();

  return useMutation<AdminPlanDto, unknown, TogglePlanStatusInput>({
    mutationFn: platformAdminApi.deactivatePlan,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getPlanMutationInvalidationKeys('deactivatePlan', variables.planId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const usePlatformAuditPreview = (
  limit = 6,
  options: { enabled?: boolean } = {}
) => {
  return useQuery<GlobalAuditPreviewItemDto[]>({
    queryKey: platformAdminKeys.auditLogsPreview(limit),
    queryFn: () => platformAdminApi.listAuditLogsPreview(limit),
    enabled: options.enabled ?? true,
    staleTime: 30 * 1000,
    retry: false,
  });
};

export const usePlatformAuditLogs = (
  query: ListGlobalAuditLogsQuery = {},
  options: { enabled?: boolean } = {}
) => {
  return useQuery<GlobalAuditLogListResult>({
    queryKey: platformAdminKeys.auditLogs(query),
    queryFn: () => platformAdminApi.listAuditLogs(query),
    enabled: options.enabled ?? true,
    placeholderData: keepPreviousData,
    retry: false,
  });
};

export const useUpdatePlatformOrganizationStatus = () => {
  const queryClient = useQueryClient();

  return useMutation<
    PlatformOrganizationStatusResult,
    unknown,
    UpdatePlatformOrganizationStatusInput
  >({
    mutationFn: platformAdminApi.updateOrganizationStatus,
    onSuccess: async (_data, variables) => {
      await invalidateKeys(
        queryClient,
        getInvalidationKeysForMutation('updateOrganizationStatus', variables.organizationId)
      );
    },
  });
};

export const useAssignOrganizationPlan = () => {
  const queryClient = useQueryClient();

  return useMutation<AdminSubscriptionMutationResultDto, unknown, AssignPlanInput>({
    mutationFn: platformAdminApi.assignPlan,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getInvalidationKeysForMutation('assignPlan', variables.organizationId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useRenewOrganizationSubscription = () => {
  const queryClient = useQueryClient();

  return useMutation<AdminSubscriptionMutationResultDto, unknown, RenewSubscriptionInput>({
    mutationFn: platformAdminApi.renewSubscription,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getInvalidationKeysForMutation('renewSubscription', variables.organizationId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useCancelOrganizationSubscription = () => {
  const queryClient = useQueryClient();

  return useMutation<
    AdminSubscriptionMutationResultDto,
    unknown,
    OrganizationSubscriptionReasonActionInput
  >({
    mutationFn: platformAdminApi.cancelSubscription,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getInvalidationKeysForMutation('cancelSubscription', variables.organizationId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useScheduleCancelOrganizationSubscription = () => {
  const queryClient = useQueryClient();

  return useMutation<
    AdminSubscriptionMutationResultDto,
    unknown,
    OrganizationSubscriptionReasonActionInput
  >({
    mutationFn: platformAdminApi.scheduleSubscriptionCancellation,
    onSuccess: async (_data, variables) => {
      await invalidateKeys(
        queryClient,
        getInvalidationKeysForMutation(
          'scheduleSubscriptionCancellation',
          variables.organizationId
        )
      );
      await queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() });
    },
  });
};

export const useSuspendOrganizationSubscription = () => {
  const queryClient = useQueryClient();

  return useMutation<
    AdminSubscriptionMutationResultDto,
    unknown,
    OrganizationSubscriptionReasonActionInput
  >({
    mutationFn: platformAdminApi.suspendSubscription,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getInvalidationKeysForMutation('suspendSubscription', variables.organizationId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useRestoreOrganizationSubscription = () => {
  const queryClient = useQueryClient();

  return useMutation<
    AdminSubscriptionMutationResultDto,
    unknown,
    OrganizationSubscriptionReasonActionInput
  >({
    mutationFn: platformAdminApi.restoreSubscription,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        invalidateKeys(
          queryClient,
          getInvalidationKeysForMutation('restoreSubscription', variables.organizationId)
        ),
        queryClient.invalidateQueries({ queryKey: platformAdminKeys.overview() }),
      ]);
    },
  });
};

export const useOverrideOrganizationEntitlement = () => {
  const queryClient = useQueryClient();

  return useMutation<
    AdminEntitlementMutationResultDto,
    unknown,
    OverrideOrganizationEntitlementInput
  >({
    mutationFn: platformAdminApi.overrideOrganizationEntitlement,
    onSuccess: async (_data, variables) => {
      await invalidateKeys(
        queryClient,
        getEntitlementInvalidationKeys(variables.organizationId)
      );
    },
  });
};

export const useResetOrganizationEntitlement = () => {
  const queryClient = useQueryClient();

  return useMutation<
    AdminEntitlementMutationResultDto,
    unknown,
    ResetOrganizationEntitlementInput
  >({
    mutationFn: platformAdminApi.resetOrganizationEntitlement,
    onSuccess: async (_data, variables) => {
      await invalidateKeys(
        queryClient,
        getEntitlementInvalidationKeys(variables.organizationId)
      );
    },
  });
};
