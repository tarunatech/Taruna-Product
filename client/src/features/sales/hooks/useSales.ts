import { useQuery } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { salesDashboardApi } from '../api/salesDashboardApi';
import { useOrders } from './useOrders';
import { useInvoices } from './useInvoices';
import { usePayments } from './usePayments';
import {
  resolveSalesResourceState,
  salesDashboardKeys,
  type SalesDashboardPermissions,
  type SalesResourceLoadState,
} from '../utils/salesDashboardHelpers';

export interface SalesDashboardResourceSlice<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
  state: SalesResourceLoadState;
}

export const useSalesDashboardSummary = (options: { enabled?: boolean } = {}) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: salesDashboardKeys.summary(orgId),
    queryFn: () => salesDashboardApi.getSummary(),
    enabled: Boolean(orgId) && (options.enabled ?? true),
    staleTime: 30 * 1000,
    retry: false,
  });
};

export const useSalesDashboard = (permissions?: Partial<SalesDashboardPermissions>) => {
  const enableCustomers = permissions?.customers ?? true;
  const enableQuotations = permissions?.quotations ?? true;
  const enableOrders = permissions?.orders ?? true;
  const enableInvoices = permissions?.invoices ?? true;
  const enablePayments = permissions?.payments ?? true;
  const enableSummary =
    enableCustomers || enableQuotations || enableOrders || enableInvoices || enablePayments;

  const summaryQuery = useSalesDashboardSummary({ enabled: enableSummary });

  // Recent lists fetched strictly with limit: 5 only when corresponding permission exists
  const ordersQuery = useOrders({ limit: 5 }, { enabled: enableOrders });
  const invoicesQuery = useInvoices({ limit: 5 }, { enabled: enableInvoices });
  const paymentsQuery = usePayments({ limit: 5 }, { enabled: enablePayments });

  const refetch = () => {
    if (enableSummary) void summaryQuery.refetch();
    if (enableOrders) void ordersQuery.refetch();
    if (enableInvoices) void invoicesQuery.refetch();
    if (enablePayments) void paymentsQuery.refetch();
  };

  return {
    summary: summaryQuery.data,
    summaryQuery: {
      data: summaryQuery.data,
      isLoading: summaryQuery.isLoading,
      isError: summaryQuery.isError,
      error: summaryQuery.error,
      refetch: summaryQuery.refetch,
      state: resolveSalesResourceState({
        enabled: enableSummary,
        isLoading: summaryQuery.isLoading,
        isError: summaryQuery.isError,
        error: summaryQuery.error,
      }),
    },
    orders: {
      data: ordersQuery.data,
      isLoading: ordersQuery.isLoading,
      isError: ordersQuery.isError,
      error: ordersQuery.error,
      refetch: ordersQuery.refetch,
      state: resolveSalesResourceState({
        enabled: enableOrders,
        isLoading: ordersQuery.isLoading,
        isError: ordersQuery.isError,
        error: ordersQuery.error,
      }),
    },
    invoices: {
      data: invoicesQuery.data,
      isLoading: invoicesQuery.isLoading,
      isError: invoicesQuery.isError,
      error: invoicesQuery.error,
      refetch: invoicesQuery.refetch,
      state: resolveSalesResourceState({
        enabled: enableInvoices,
        isLoading: invoicesQuery.isLoading,
        isError: invoicesQuery.isError,
        error: invoicesQuery.error,
      }),
    },
    payments: {
      data: paymentsQuery.data,
      isLoading: paymentsQuery.isLoading,
      isError: paymentsQuery.isError,
      error: paymentsQuery.error,
      refetch: paymentsQuery.refetch,
      state: resolveSalesResourceState({
        enabled: enablePayments,
        isLoading: paymentsQuery.isLoading,
        isError: paymentsQuery.isError,
        error: paymentsQuery.error,
      }),
    },
    isLoading: summaryQuery.isLoading,
    isError: summaryQuery.isError,
    error: summaryQuery.error,
    refetch,
  };
};

export { useCustomers, useCustomerDetail } from './useCustomers';
export { useQuotations, useQuotationDetail } from './useQuotations';
export { useOrders, useOrderDetail } from './useOrders';
export { useInvoices, useInvoiceDetail } from './useInvoices';
export { usePayments, usePaymentDetail, useInvoicePayments } from './usePayments';
