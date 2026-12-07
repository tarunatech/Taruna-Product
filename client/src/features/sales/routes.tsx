import { RouteObject } from 'react-router-dom';
import { RoutePermissionGuard } from '@/components/common/RequirePermission';
import { SalesDashboardPage } from './pages/SalesDashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { OrdersPage } from './pages/OrdersPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { PaymentsPage } from './pages/PaymentsPage';

export const salesRoutes: RouteObject[] = [
  {
    path: 'sales',
    element: (
      <RoutePermissionGuard
        anyPermission={[
          'sales.customer.view',
          'sales.order.view',
          'sales.invoice.view',
          'sales.payment.view',
        ]}
      >
        <SalesDashboardPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'sales/customers',
    element: (
      <RoutePermissionGuard permission="sales.customer.view">
        <CustomersPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'sales/quotations',
    element: (
      <RoutePermissionGuard permission="sales.order.view">
        <QuotationsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'sales/orders',
    element: (
      <RoutePermissionGuard permission="sales.order.view">
        <OrdersPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'sales/invoices',
    element: (
      <RoutePermissionGuard permission="sales.invoice.view">
        <InvoicesPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'sales/payments',
    element: (
      <RoutePermissionGuard permission="sales.payment.view">
        <PaymentsPage />
      </RoutePermissionGuard>
    ),
  },
];
