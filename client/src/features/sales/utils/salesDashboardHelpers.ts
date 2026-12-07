export const salesDashboardKeys = {
  all: ['sales', 'dashboard'] as const,
  summary: (organizationId?: string | null) =>
    ['sales', 'dashboard', 'summary', organizationId || 'none'] as const,
};

export const SALES_DASHBOARD_PERMISSIONS = {
  customers: 'sales.customer.view',
  quotations: 'sales.order.view',
  orders: 'sales.order.view',
  invoices: 'sales.invoice.view',
  payments: 'sales.payment.view',
} as const;

export interface SalesDashboardPermissions {
  customers: boolean;
  quotations: boolean;
  orders: boolean;
  invoices: boolean;
  payments: boolean;
}

export function resolveSalesDashboardPermissions(
  hasPermission: (permissionKey: string) => boolean
): SalesDashboardPermissions {
  return {
    customers: hasPermission(SALES_DASHBOARD_PERMISSIONS.customers),
    quotations: hasPermission(SALES_DASHBOARD_PERMISSIONS.quotations),
    orders: hasPermission(SALES_DASHBOARD_PERMISSIONS.orders),
    invoices: hasPermission(SALES_DASHBOARD_PERMISSIONS.invoices),
    payments: hasPermission(SALES_DASHBOARD_PERMISSIONS.payments),
  };
}

export type SalesResourceLoadState = 'disabled' | 'loading' | 'forbidden' | 'error' | 'ready';

export function isSalesForbiddenError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as {
    status?: number;
    response?: {
      status?: number;
      data?: { code?: string };
    };
  };
  return (
    err.response?.status === 403 ||
    err.status === 403 ||
    err.response?.data?.code === 'FORBIDDEN'
  );
}

export function resolveSalesResourceState(params: {
  enabled: boolean;
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
}): SalesResourceLoadState {
  if (!params.enabled) {
    return 'disabled';
  }
  if (params.isLoading) {
    return 'loading';
  }
  if (params.isError) {
    return isSalesForbiddenError(params.error) ? 'forbidden' : 'error';
  }
  return 'ready';
}

import { classifyDashboardApiError } from '../../../utils/apiError';

export function extractSalesErrorMessage(error: unknown, fallback = 'Request failed'): string {
  return classifyDashboardApiError(error, fallback).userMessage;
}
