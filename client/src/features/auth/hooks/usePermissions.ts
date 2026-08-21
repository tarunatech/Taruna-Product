import { useQuery } from '@tanstack/react-query';
import { apiClient, getCurrentOrganizationId, getAccessToken } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';

export interface UserPermissionsData {
  userId: string;
  organizationId: string;
  roles: string[];
  permissions: string[];
}

export const usePermissions = () => {
  const token = getAccessToken();
  const orgId = getCurrentOrganizationId();

  const { data, isLoading, refetch } = useQuery<UserPermissionsData>({
    queryKey: ['me', 'permissions', orgId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<UserPermissionsData>>('/me/permissions');
      return response.data.data;
    },
    enabled: !!token && !!orgId,
    staleTime: 60 * 1000, // 1 minute fresh cache
  });

  const permissions = data?.permissions || [];
  const roles = data?.roles || [];
  const isOwner = roles.some((r) => r.toLowerCase() === 'owner');

  const hasPermission = (permissionKey: string): boolean => {
    if (isOwner) return true;
    return permissions.includes(permissionKey);
  };

  const hasAnyPermission = (permissionKeys: string[]): boolean => {
    if (isOwner) return true;
    return permissionKeys.some((k) => permissions.includes(k));
  };

  const hasAllPermissions = (permissionKeys: string[]): boolean => {
    if (isOwner) return true;
    return permissionKeys.every((k) => permissions.includes(k));
  };

  return {
    permissions,
    roles,
    isOwner,
    isLoading,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    refetchPermissions: refetch,
  };
};
