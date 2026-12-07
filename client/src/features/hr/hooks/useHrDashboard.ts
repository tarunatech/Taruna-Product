import { useQuery } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { hrDashboardApi } from '../api/hrDashboardApi';

export const hrDashboardKeys = {
  summary: (organizationId?: string | null) =>
    ['hr', 'dashboard', 'summary', organizationId || 'none'] as const,
};

export const useHrDashboard = (options: { enabled?: boolean } = {}) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: hrDashboardKeys.summary(orgId),
    queryFn: () => hrDashboardApi.getSummary(),
    enabled: Boolean(orgId) && (options.enabled ?? true),
    staleTime: 30 * 1000,
    retry: false,
  });
};
