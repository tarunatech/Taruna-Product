import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { purchaseRequestsApi } from '../api/purchaseRequestsApi';
import {
  CreatePurchaseRequestInput,
  PurchaseRequestStatus,
  UpdatePurchaseRequestInput,
} from '../types/purchase.types';

export const usePurchaseRequests = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: PurchaseRequestStatus;
    supplierId?: string;
    dateFrom?: string;
    dateTo?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['purchase', 'requests', orgId, params],
    queryFn: () => purchaseRequestsApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreatePurchaseRequestInput) => purchaseRequestsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'requests', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdatePurchaseRequestInput) => purchaseRequestsApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'requests', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: PurchaseRequestStatus }) =>
      purchaseRequestsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'requests', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => purchaseRequestsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'requests', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  return {
    ...listQuery,
    createPurchaseRequest: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updatePurchaseRequest: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updatePurchaseRequestStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    deletePurchaseRequest: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
