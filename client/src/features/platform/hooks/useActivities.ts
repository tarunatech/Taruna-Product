import { useQuery } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { activitiesApi } from '../api/activitiesApi';
import { PlatformActivityQuery } from '../types/platform.types';

export const useActivities = (params?: PlatformActivityQuery) => {
  const orgId = useOrganizationId();

  return useQuery({
    queryKey: ['platform', 'activities', orgId, params],
    queryFn: () => activitiesApi.list(params),
    enabled: !!orgId,
    retry: false,
  });
};
