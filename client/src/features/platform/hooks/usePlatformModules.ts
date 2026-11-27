import { useQuery } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { platformModulesApi } from '../api/platformModulesApi';

export const usePlatformModules = () => {
  const orgId = useOrganizationId();

  return useQuery({
    queryKey: ['platform', 'modules', orgId],
    queryFn: platformModulesApi.list,
    enabled: !!orgId,
    retry: false,
  });
};
