import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { settingsApi } from '../api/settingsApi';
import { UpdateSettingInput } from '../types/platform.types';

export const useSettings = (module?: string) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['platform', 'settings', orgId, module || 'all'],
    queryFn: () => settingsApi.getAll(module),
    enabled: !!orgId,
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateSettingInput) => settingsApi.set(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'settings', orgId] });
    },
  });

  return {
    settings: query.data || {},
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    saveSetting: updateMutation.mutateAsync,
    isSaving: updateMutation.isPending,
  };
};
