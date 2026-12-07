import type { QueryClient } from '@tanstack/react-query';

export type DashboardMutationScope = 'crm' | 'sales' | 'purchase' | 'hr';

/**
 * Invalidates both the module summary cache and the tenant workspace summary cache
 * strictly for the active organization ID.
 */
export function invalidateDashboardSummaries(
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
  scope: DashboardMutationScope,
  organizationId?: string | null
): void {
  if (!organizationId) {
    return;
  }

  void queryClient.invalidateQueries({
    queryKey: ['dashboard', 'summary', organizationId],
  });

  if (scope === 'crm') {
    void queryClient.invalidateQueries({
      queryKey: ['crm', 'dashboard', organizationId],
    });
    return;
  }

  void queryClient.invalidateQueries({
    queryKey: [scope, 'dashboard', 'summary', organizationId],
  });
}
