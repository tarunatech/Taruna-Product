import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { suppliersApi } from '../api/suppliersApi';
import {
  CreateSupplierInput,
  SupplierStatus,
  UpdateSupplierInput,
} from '../types/purchase.types';

export const useSuppliers = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: SupplierStatus;
    city?: string;
    country?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['purchase', 'suppliers', orgId, params],
    queryFn: () => suppliersApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateSupplierInput) => suppliersApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'suppliers', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateSupplierInput) => suppliersApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'suppliers', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => suppliersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'suppliers', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  return {
    ...listQuery,
    createSupplier: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateSupplier: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteSupplier: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
