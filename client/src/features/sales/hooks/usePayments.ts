import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { paymentsApi } from '../api/paymentsApi';
import {
  CreatePaymentInput,
  PaymentMethod,
  PaymentStatus,
  UpdatePaymentStatusInput,
} from '../types/sales.types';

export const usePayments = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    invoiceId?: string;
    customerId?: string;
    paymentMethod?: PaymentMethod;
    status?: PaymentStatus;
    dateFrom?: string;
    dateTo?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['sales', 'payments', orgId, params],
    queryFn: () => paymentsApi.getAll(params),
    enabled: Boolean(orgId) && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreatePaymentInput) => paymentsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'payments', orgId] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const voidOrRefundMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdatePaymentStatusInput }) =>
      paymentsApi.voidOrRefund(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'payments', orgId] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => paymentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'payments', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  return {
    ...listQuery,
    createPayment: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    voidOrRefundPayment: voidOrRefundMutation.mutateAsync,
    isUpdatingStatus: voidOrRefundMutation.isPending,
    deletePayment: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const usePaymentDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['sales', 'payments', orgId, id],
    queryFn: () => paymentsApi.getById(id),
    enabled: !!orgId && !!id,
  });
};

export const useInvoicePayments = (invoiceId: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['sales', 'payments', orgId, 'invoice', invoiceId],
    queryFn: () => paymentsApi.getByInvoice(invoiceId),
    enabled: !!orgId && !!invoiceId,
  });
};
