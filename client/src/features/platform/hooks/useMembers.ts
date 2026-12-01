import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { rbacApi } from '../api/rbacApi';

export const useMembers = () => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['platform', 'members', orgId],
    queryFn: rbacApi.listMembers,
    enabled: !!orgId,
  });

  const assignRoleMutation = useMutation({
    mutationFn: ({ membershipId, roleId }: { membershipId: string; roleId: string }) =>
      rbacApi.assignMemberRole(membershipId, roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'members', orgId] });
      queryClient.invalidateQueries({ queryKey: ['me', 'permissions', orgId] });
    },
  });

  const removeRoleMutation = useMutation({
    mutationFn: ({ membershipId, roleId }: { membershipId: string; roleId: string }) =>
      rbacApi.removeMemberRole(membershipId, roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'members', orgId] });
      queryClient.invalidateQueries({ queryKey: ['me', 'permissions', orgId] });
    },
  });

  return {
    members: listQuery.data || [],
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    error: listQuery.error,
    refetch: listQuery.refetch,
    assignRole: assignRoleMutation.mutateAsync,
    isAssigning: assignRoleMutation.isPending,
    removeRole: removeRoleMutation.mutateAsync,
    isRemoving: removeRoleMutation.isPending,
  };
};
