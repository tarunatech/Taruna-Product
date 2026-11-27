import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { rbacApi } from '../api/rbacApi';
import { CreateRoleInput, UpdateRoleInput } from '../types/platform.types';

export const useRoles = () => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['platform', 'roles', orgId],
    queryFn: rbacApi.listRoles,
    enabled: !!orgId,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateRoleInput) => rbacApi.createRole(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'roles', orgId] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateRoleInput) => rbacApi.updateRole(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'roles', orgId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => rbacApi.deleteRole(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'roles', orgId] });
      queryClient.invalidateQueries({ queryKey: ['platform', 'members', orgId] });
    },
  });

  const setPermissionsMutation = useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: string[] }) =>
      rbacApi.setRolePermissions(id, permissions),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'roles', orgId] });
      queryClient.invalidateQueries({ queryKey: ['me', 'permissions', orgId] });
    },
  });

  return {
    roles: listQuery.data || [],
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    error: listQuery.error,
    refetch: listQuery.refetch,
    createRole: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateRole: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteRole: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    setRolePermissions: setPermissionsMutation.mutateAsync,
    isSettingPermissions: setPermissionsMutation.isPending,
  };
};

export const useRoleDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['platform', 'roles', orgId, id],
    queryFn: () => rbacApi.getRoleById(id),
    enabled: !!orgId && !!id,
  });
};
