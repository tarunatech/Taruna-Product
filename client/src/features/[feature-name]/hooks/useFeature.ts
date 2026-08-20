import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { featureApi } from '../api/featureApi';
import { CreateFeatureInput, UpdateFeatureInput } from '../types/featureTypes';

export const useFeatures = (params?: { page?: number; limit?: number; search?: string }) => {
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['features', params],
    queryFn: () => featureApi.getAll(params),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateFeatureInput) => featureApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['features'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateFeatureInput) => featureApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['features'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => featureApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['features'] });
    },
  });

  return {
    ...listQuery,
    createFeature: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateFeature: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteFeature: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useFeatureDetail = (id: string) => {
  return useQuery({
    queryKey: ['features', id],
    queryFn: () => featureApi.getById(id),
    enabled: !!id,
  });
};
