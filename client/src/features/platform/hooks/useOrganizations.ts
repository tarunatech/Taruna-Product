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

  const switchOrganization = (nextOrgId: string) => {
    if (!nextOrgId || nextOrgId === orgId) return;
    setCurrentOrganizationId(nextOrgId);
    queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
    queryClient.invalidateQueries({ queryKey: ['platform'] });
    queryClient.invalidateQueries({ queryKey: ['crm'] });
    queryClient.invalidateQueries({ queryKey: ['sales'] });
  };

  const createMutation = useMutation({
    mutationFn: (input: CreateOrganizationInput) => organizationApi.create(input),
    onSuccess: (created) => {
      setCurrentOrganizationId(created.id);
      queryClient.invalidateQueries({ queryKey: ['platform', 'organizations'] });
      queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
      queryClient.invalidateQueries({ queryKey: ['crm'] });
      queryClient.invalidateQueries({ queryKey: ['sales'] });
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
