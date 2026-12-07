import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { supplierBillsApi } from '../api/supplierBillsApi';
import {
  CreateSupplierBillInput,
  RecordBillPaymentInput,
  SupplierBillStatus,
  UpdateSupplierBillInput,
} from '../types/purchase.types';

export const useSupplierBills = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: SupplierBillStatus;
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
    queryKey: ['purchase', 'bills', orgId, params],
    queryFn: () => supplierBillsApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateSupplierBillInput) => supplierBillsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'bills', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateSupplierBillInput) => supplierBillsApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'bills', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SupplierBillStatus }) =>
      supplierBillsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'bills', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const recordPaymentMutation = useMutation({
    mutationFn: (input: RecordBillPaymentInput) => supplierBillsApi.recordPayment(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'bills', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => supplierBillsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase', 'bills', orgId] });
      invalidateDashboardSummaries(queryClient, 'purchase', orgId);
    },
  });

  return {
    ...listQuery,
    createSupplierBill: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateSupplierBill: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateSupplierBillStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    recordBillPayment: recordPaymentMutation.mutateAsync,
    isRecordingPayment: recordPaymentMutation.isPending,
    deleteSupplierBill: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
