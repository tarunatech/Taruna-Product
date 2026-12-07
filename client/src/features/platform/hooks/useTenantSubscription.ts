import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getAccessToken, useOrganizationId } from '@/app/api/apiClient';
import { organizationApi } from '../api/organizationApi';
import type {
  DiscoverableUserOrganization,
  MemberModuleEntitlementDto,
  MemberWorkspaceEntitlementsDto,
  TenantSubscriptionHistoryResult,
  TenantSubscriptionSummaryDto,
} from '../types/platform.types';
import {
  DEFAULT_TENANT_HISTORY_PAGE_SIZE,
  evaluateRequireModuleAccess,
  isValidTenantOrgId,
  resolveEntitlementQueryViewState,
  tenantSubscriptionKeys,
} from '../utils/tenantSubscriptionHelpers';

export { tenantSubscriptionKeys };

export const useDiscoverableOrganizations = () => {
  return useQuery<DiscoverableUserOrganization[]>({
    queryKey: tenantSubscriptionKeys.discoverableOrganizations(),
    queryFn: organizationApi.listDiscoverable,
    retry: false,
  });
};

export const useMeEntitlements = (options: { enabled?: boolean } = {}) => {
  const token = getAccessToken();
  const orgId = useOrganizationId();
  const validOrgId = isValidTenantOrgId(orgId) ? orgId.trim() : '';
  const hasContext = Boolean(token && validOrgId && (options.enabled ?? true));

  const query = useQuery<MemberWorkspaceEntitlementsDto>({
    queryKey: tenantSubscriptionKeys.meEntitlements(validOrgId),
    queryFn: organizationApi.getMyEntitlements,
    enabled: hasContext,
    staleTime: 60 * 1000,
    retry: false,
  });

  const viewState = resolveEntitlementQueryViewState({
    hasContext,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    hasData: Boolean(query.data),
  });

  const modules: MemberModuleEntitlementDto[] = query.data?.modules || [];
  const isInitialLoading = viewState === 'initial_loading';
  const isResolving = isInitialLoading;

  const isModuleEnabled = (productKey: string, moduleKey: string): boolean => {
    if (!query.data) return false;
    return query.data.modules.some(
      (mod) => mod.productKey === productKey && mod.moduleKey === moduleKey && mod.isEnabled
    );
  };

  const isModuleAccessible = (productKey: string, moduleKey: string): boolean => {
    return (
      evaluateRequireModuleAccess({
        queryStatus: viewState,
        entitlements: query.data,
        productKey,
        moduleKey,
      }).status === 'allow'
    );
  };

  return {
    ...query,
    entitlements: query.data,
    modules,
    hasContext,
    viewState,
    isInitialLoading,
    isResolving,
    isModuleEnabled,
    isModuleAccessible,
  };
};

export const useTenantSubscriptionSummary = (organizationId?: string | null) => {
  const validOrgId = isValidTenantOrgId(organizationId) ? organizationId.trim() : '';

  return useQuery<TenantSubscriptionSummaryDto>({
    queryKey: tenantSubscriptionKeys.subscriptionSummary(validOrgId),
    queryFn: () => organizationApi.getSubscriptionSummary(validOrgId),
    enabled: Boolean(validOrgId),
    retry: false,
  });
};

export const useTenantSubscriptionHistory = (
  organizationId?: string | null,
  page = 1,
  limit = DEFAULT_TENANT_HISTORY_PAGE_SIZE,
  options: { enabled?: boolean } = {}
) => {
  const validOrgId = isValidTenantOrgId(organizationId) ? organizationId.trim() : '';

  return useQuery<TenantSubscriptionHistoryResult>({
    queryKey: tenantSubscriptionKeys.subscriptionHistory(validOrgId, page, limit),
    queryFn: () => organizationApi.getSubscriptionHistory(validOrgId, { page, limit }),
    enabled: Boolean(validOrgId) && (options.enabled ?? true),
    placeholderData: keepPreviousData,
    retry: false,
  });
};
