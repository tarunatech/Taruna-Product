import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { receiptsApi } from '../api/receiptsApi';
import {
  CreateReceiptInput,
  ReceiptStatus,
  UpdateReceiptInput,
} from '../types/purchase.types';

export const useReceipts = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: ReceiptStatus;
    supplierId?: string;
    purchaseOrderId?: string;
    dateFrom?: string;
    dateTo?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['purchase', 'receipts', orgId, params],
    queryFn: () => receiptsApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateReceiptInput) => receiptsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'receipts', orgId] });
      queryClient.invalidateQueries({ queryKey: ['purchase', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateReceiptInput) => receiptsApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'receipts', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReceiptStatus }) =>
      receiptsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'receipts', orgId] });
      queryClient.invalidateQueries({ queryKey: ['purchase', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => receiptsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'receipts', orgId] });
      queryClient.invalidateQueries({ queryKey: ['purchase', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  return {
    ...listQuery,
    createReceipt: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateReceipt: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateReceiptStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    deleteReceipt: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
