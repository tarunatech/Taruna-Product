import { useQuery } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { purchaseDashboardApi } from '../api/purchaseDashboardApi';

export const purchaseDashboardKeys = {
  summary: (organizationId?: string | null) =>
    ['purchase', 'dashboard', 'summary', organizationId || 'none'] as const,
};

export const usePurchaseDashboard = (options: { enabled?: boolean } = {}) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: purchaseDashboardKeys.summary(orgId),
    queryFn: () => purchaseDashboardApi.getSummary(),
    enabled: Boolean(orgId) && (options.enabled ?? true),
    staleTime: 30 * 1000,
    retry: false,
  });
};
