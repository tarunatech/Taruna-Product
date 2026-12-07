import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { setCurrentOrganizationId, useOrganizationId } from '@/app/api/apiClient';
import { organizationApi } from '../api/organizationApi';
import { CreateOrganizationInput } from '../types/platform.types';

export const useOrganizations = () => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['platform', 'organizations'],
    queryFn: organizationApi.list,
    staleTime: 60 * 1000,
  });

  const currentOrgQuery = useQuery({
    queryKey: ['platform', 'organizations', 'current', orgId],
    queryFn: organizationApi.getCurrent,
    enabled: !!orgId,
    staleTime: 60 * 1000,
  });

  const invalidateOrganizationScopedQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
    queryClient.invalidateQueries({ queryKey: ['me', 'entitlements'] });
    queryClient.invalidateQueries({ queryKey: ['platform'] });
    queryClient.invalidateQueries({ queryKey: ['crm'] });
    queryClient.invalidateQueries({ queryKey: ['sales'] });
    queryClient.invalidateQueries({ queryKey: ['hr'] });
    queryClient.invalidateQueries({ queryKey: ['purchase'] });
    queryClient.invalidateQueries({ queryKey: ['tenant'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  /**
   * Switches active organization context only after backend membership verification
   * (`GET /organizations/:id` verifies ACTIVE membership) so an arbitrary/unauthorized org ID
   * can never be written into `active_org_id`.
   */
  const switchOrganization = async (nextOrgId: string): Promise<void> => {
    if (!nextOrgId || nextOrgId === orgId) return;
    const verifiedOrg = await organizationApi.getById(nextOrgId);
    if (!verifiedOrg || verifiedOrg.status !== 'ACTIVE') {
      throw new Error('Selected organization is not active or accessible.');
    }
    setCurrentOrganizationId(verifiedOrg.id);
    invalidateOrganizationScopedQueries();
  };

  const createMutation = useMutation({
    mutationFn: (input: CreateOrganizationInput) => organizationApi.create(input),
    onSuccess: (created) => {
      setCurrentOrganizationId(created.id);
      queryClient.invalidateQueries({ queryKey: ['platform', 'organizations'] });
      invalidateOrganizationScopedQueries();
    },
  });

  return {
    organizations: listQuery.data || [],
    isLoadingList: listQuery.isLoading,
    isErrorList: listQuery.isError,
    errorList: listQuery.error,
    refetchList: listQuery.refetch,
    currentOrg: currentOrgQuery.data,
    isLoadingCurrent: currentOrgQuery.isLoading,
    activeOrgId: orgId,
    switchOrganization,
    createOrganization: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
  };
};
