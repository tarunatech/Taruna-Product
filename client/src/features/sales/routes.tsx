import { RouteObject } from 'react-router-dom';
import { SalesDashboardPage } from './pages/SalesDashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { OrdersPage } from './pages/OrdersPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { PaymentsPage } from './pages/PaymentsPage';

export const salesRoutes: RouteObject[] = [
  {
    path: 'sales',
    element: <SalesDashboardPage />,
  },
  {
    path: 'sales/customers',
    element: <CustomersPage />,
  },
  {
    path: 'sales/quotations',
    element: <QuotationsPage />,
  },
  {
    path: 'sales/orders',
    element: <OrdersPage />,
  },
  {
    path: 'sales/invoices',
    element: <InvoicesPage />,
  },
  {
    path: 'sales/payments',
    element: <PaymentsPage />,
  },
];
