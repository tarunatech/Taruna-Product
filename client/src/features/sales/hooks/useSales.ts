import { useCustomers } from './useCustomers';
import { useQuotations } from './useQuotations';
import { useOrders } from './useOrders';
import { useInvoices } from './useInvoices';
import { usePayments } from './usePayments';

export const useSalesDashboard = () => {
  const customersQuery = useCustomers({ limit: 50 });
  const quotationsQuery = useQuotations({ limit: 50 });
  const ordersQuery = useOrders({ limit: 50 });
  const invoicesQuery = useInvoices({ limit: 50 });
  const paymentsQuery = usePayments({ limit: 50 });

  const isLoading =
    customersQuery.isLoading ||
    quotationsQuery.isLoading ||
    ordersQuery.isLoading ||
    invoicesQuery.isLoading ||
    paymentsQuery.isLoading;

  const isError =
    customersQuery.isError ||
    quotationsQuery.isError ||
    ordersQuery.isError ||
    invoicesQuery.isError ||
    paymentsQuery.isError;

  const error =
    customersQuery.error ||
    quotationsQuery.error ||
    ordersQuery.error ||
    invoicesQuery.error ||
    paymentsQuery.error;

  const refetch = () => {
    customersQuery.refetch();
    quotationsQuery.refetch();
    ordersQuery.refetch();
    invoicesQuery.refetch();
    paymentsQuery.refetch();
  };

  return {
    customersData: customersQuery.data,
    quotationsData: quotationsQuery.data,
    ordersData: ordersQuery.data,
    invoicesData: invoicesQuery.data,
    paymentsData: paymentsQuery.data,
    isLoading,
    isError,
    error,
    refetch,
  };
};

export { useCustomers, useCustomerDetail } from './useCustomers';
export { useQuotations, useQuotationDetail } from './useQuotations';
export { useOrders, useOrderDetail } from './useOrders';
export { useInvoices, useInvoiceDetail } from './useInvoices';
export { usePayments, usePaymentDetail, useInvoicePayments } from './usePayments';
