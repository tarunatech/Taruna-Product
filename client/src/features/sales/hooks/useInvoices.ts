import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { invoicesApi } from '../api/invoicesApi';
import {
  CreateInvoiceFromOrderInput,
  CreateInvoiceInput,
  InvoiceStatus,
  RecordInvoicePaymentInput,
  UpdateInvoiceInput,
} from '../types/sales.types';

export const useInvoices = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: InvoiceStatus;
    customerId?: string;
    salesOrderId?: string;
    dateFrom?: string;
    dateTo?: string;
    overdue?: boolean;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['sales', 'invoices', orgId, params],
    queryFn: () => invoicesApi.getAll(params),
    enabled: Boolean(orgId) && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateInvoiceInput) => invoicesApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const createFromOrderMutation = useMutation({
    mutationFn: (input: CreateInvoiceFromOrderInput) => invoicesApi.createFromSalesOrder(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateInvoiceInput) => invoicesApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: InvoiceStatus }) =>
      invoicesApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const recordPaymentMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: RecordInvoicePaymentInput }) =>
      invoicesApi.recordPayment(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'payments', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => invoicesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  return {
    ...listQuery,
    createInvoice: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    createFromOrder: createFromOrderMutation.mutateAsync,
    isCreatingFromOrder: createFromOrderMutation.isPending,
    updateInvoice: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateInvoiceStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    recordInvoicePayment: recordPaymentMutation.mutateAsync,
    isRecordingPayment: recordPaymentMutation.isPending,
    deleteInvoice: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useInvoiceDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['sales', 'invoices', orgId, id],
    queryFn: () => invoicesApi.getById(id),
    enabled: !!orgId && !!id,
  });
};
