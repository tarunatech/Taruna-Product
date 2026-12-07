import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { quotationsApi } from '../api/quotationsApi';
import { ordersApi } from '../api/ordersApi';
import {
  CreateOrderFromQuotationInput,
  CreateQuotationInput,
  QuotationStatus,
  UpdateQuotationInput,
} from '../types/sales.types';

export const useQuotations = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: QuotationStatus;
    customerId?: string;
    dateFrom?: string;
    dateTo?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['sales', 'quotations', orgId, params],
    queryFn: () => quotationsApi.getAll(params),
    enabled: Boolean(orgId) && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateQuotationInput) => quotationsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'quotations', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateQuotationInput) => quotationsApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'quotations', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: QuotationStatus }) =>
      quotationsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'quotations', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const convertToOrderMutation = useMutation({
    mutationFn: (input: CreateOrderFromQuotationInput) => ordersApi.createFromQuotation(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'quotations', orgId] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => quotationsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'quotations', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  return {
    ...listQuery,
    createQuotation: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateQuotation: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateQuotationStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    convertToOrder: convertToOrderMutation.mutateAsync,
    isConverting: convertToOrderMutation.isPending,
    deleteQuotation: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useQuotationDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['sales', 'quotations', orgId, id],
    queryFn: () => quotationsApi.getById(id),
    enabled: !!orgId && !!id,
  });
};
