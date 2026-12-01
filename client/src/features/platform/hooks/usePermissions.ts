import { useQuery } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { rbacApi } from '../api/rbacApi';

export const usePermissionCatalog = () => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['platform', 'permissions', 'catalog', orgId],
    queryFn: rbacApi.listPermissions,
    enabled: !!orgId,
    staleTime: 5 * 60 * 1000,
  });
};

export { usePermissions } from '@/features/auth/hooks/usePermissions';
