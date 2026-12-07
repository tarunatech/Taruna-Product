import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { ordersApi } from '../api/ordersApi';
import { invoicesApi } from '../api/invoicesApi';
import {
  CreateInvoiceFromOrderInput,
  CreateOrderFromQuotationInput,
  CreateSalesOrderInput,
  SalesOrderStatus,
  UpdateSalesOrderInput,
} from '../types/sales.types';

export const useOrders = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: SalesOrderStatus;
    customerId?: string;
    quotationId?: string;
    dateFrom?: string;
    dateTo?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['sales', 'orders', orgId, params],
    queryFn: () => ordersApi.getAll(params),
    enabled: Boolean(orgId) && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateSalesOrderInput) => ordersApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const createFromQuotationMutation = useMutation({
    mutationFn: (input: CreateOrderFromQuotationInput) => ordersApi.createFromQuotation(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'quotations', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateSalesOrderInput) => ordersApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SalesOrderStatus }) =>
      ordersApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const convertToInvoiceMutation = useMutation({
    mutationFn: (input: CreateInvoiceFromOrderInput) => invoicesApi.createFromSalesOrder(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ordersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'orders', orgId] });
      invalidateDashboardSummaries(queryClient, 'sales', orgId);
    },
  });

  return {
    ...listQuery,
    createOrder: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    createFromQuotation: createFromQuotationMutation.mutateAsync,
    isCreatingFromQuotation: createFromQuotationMutation.isPending,
    updateOrder: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateOrderStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    convertToInvoice: convertToInvoiceMutation.mutateAsync,
    isConvertingToInvoice: convertToInvoiceMutation.isPending,
    deleteOrder: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useOrderDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['sales', 'orders', orgId, id],
    queryFn: () => ordersApi.getById(id),
    enabled: !!orgId && !!id,
  });
};
