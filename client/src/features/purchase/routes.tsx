import { RouteObject } from 'react-router-dom';
import { RequirePermission } from '@/components/common/RequirePermission';
import { PurchaseDashboardPage } from './pages/PurchaseDashboardPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { PurchaseRequestsPage } from './pages/PurchaseRequestsPage';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage';
import { ReceiptsPage } from './pages/ReceiptsPage';
import { SupplierBillsPage } from './pages/SupplierBillsPage';

const AccessDenied = () => (
  <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
    You do not have permission to view this Purchase module.
  </div>
);

export const purchaseRoutes: RouteObject[] = [
  {
    path: 'purchase',
    element: (
      <RequirePermission
        anyPermission={[
          'purchase.supplier.view',
          'purchase.request.view',
          'purchase.order.view',
          'purchase.receipt.view',
          'purchase.bill.view',
        ]}
        fallback={<AccessDenied />}
      >
        <PurchaseDashboardPage />
      </RequirePermission>
    ),
  },
  {
    path: 'purchase/suppliers',
    element: (
      <RequirePermission permission="purchase.supplier.view" fallback={<AccessDenied />}>
        <SuppliersPage />
      </RequirePermission>
    ),
  },
  {
    path: 'purchase/requests',
    element: (
      <RequirePermission permission="purchase.request.view" fallback={<AccessDenied />}>
        <PurchaseRequestsPage />
      </RequirePermission>
    ),
  },
  {
    path: 'purchase/orders',
    element: (
      <RequirePermission permission="purchase.order.view" fallback={<AccessDenied />}>
        <PurchaseOrdersPage />
      </RequirePermission>
    ),
  },
  {
    path: 'purchase/receipts',
    element: (
      <RequirePermission permission="purchase.receipt.view" fallback={<AccessDenied />}>
        <ReceiptsPage />
      </RequirePermission>
    ),
  },
  {
    path: 'purchase/bills',
    element: (
      <RequirePermission permission="purchase.bill.view" fallback={<AccessDenied />}>
        <SupplierBillsPage />
      </RequirePermission>
    ),
  },
];
