import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { purchaseOrdersApi } from '../api/purchaseOrdersApi';
import {
  CreatePurchaseOrderInput,
  PurchaseOrderStatus,
  UpdatePurchaseOrderInput,
} from '../types/purchase.types';

export const usePurchaseOrders = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: PurchaseOrderStatus;
    supplierId?: string;
    purchaseRequestId?: string;
    dateFrom?: string;
    dateTo?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['purchase', 'orders', orgId, params],
    queryFn: () => purchaseOrdersApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreatePurchaseOrderInput) => purchaseOrdersApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdatePurchaseOrderInput) => purchaseOrdersApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: PurchaseOrderStatus }) =>
      purchaseOrdersApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => purchaseOrdersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  return {
    ...listQuery,
    createPurchaseOrder: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updatePurchaseOrder: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updatePurchaseOrderStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    deletePurchaseOrder: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
