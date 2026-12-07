import { useQuery } from '@tanstack/react-query';
import { getAccessToken, useOrganizationId } from '@/app/api/apiClient';
import { isValidTenantOrgId } from '@/features/platform/utils/tenantSubscriptionHelpers';
import { dashboardApi } from '../api/dashboardApi';
import type { TenantDashboardSummaryDto } from '../types/dashboard.types';
import { tenantDashboardKeys } from '../utils/tenantDashboardHelpers';

export const useTenantDashboardSummary = (options: { enabled?: boolean } = {}) => {
  const token = getAccessToken();
  const orgId = useOrganizationId();
  const validOrgId = isValidTenantOrgId(orgId) ? orgId.trim() : '';

  return useQuery<TenantDashboardSummaryDto>({
    queryKey: tenantDashboardKeys.summary(validOrgId),
    queryFn: dashboardApi.getSummary,
    enabled: Boolean(token && validOrgId && (options.enabled ?? true)),
    staleTime: 30 * 1000,
    retry: false,
  });
};
