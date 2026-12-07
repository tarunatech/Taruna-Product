import { RouteObject } from 'react-router-dom';
import { RoutePermissionGuard } from '@/components/common/RequirePermission';
import { PurchaseDashboardPage } from './pages/PurchaseDashboardPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { PurchaseRequestsPage } from './pages/PurchaseRequestsPage';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage';
import { ReceiptsPage } from './pages/ReceiptsPage';
import { SupplierBillsPage } from './pages/SupplierBillsPage';

const PURCHASE_ACCESS_DENIED_MESSAGE = 'You do not have permission to access this Purchase module view.';

export const purchaseRoutes: RouteObject[] = [
  {
    path: 'purchase',
    element: (
      <RoutePermissionGuard
        anyPermission={[
          'purchase.supplier.view',
          'purchase.request.view',
          'purchase.order.view',
          'purchase.receipt.view',
          'purchase.bill.view',
        ]}
        message={PURCHASE_ACCESS_DENIED_MESSAGE}
      >
        <PurchaseDashboardPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'purchase/suppliers',
    element: (
      <RoutePermissionGuard permission="purchase.supplier.view" message={PURCHASE_ACCESS_DENIED_MESSAGE}>
        <SuppliersPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'purchase/requests',
    element: (
      <RoutePermissionGuard permission="purchase.request.view" message={PURCHASE_ACCESS_DENIED_MESSAGE}>
        <PurchaseRequestsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'purchase/orders',
    element: (
      <RoutePermissionGuard permission="purchase.order.view" message={PURCHASE_ACCESS_DENIED_MESSAGE}>
        <PurchaseOrdersPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'purchase/receipts',
    element: (
      <RoutePermissionGuard permission="purchase.receipt.view" message={PURCHASE_ACCESS_DENIED_MESSAGE}>
        <ReceiptsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'purchase/bills',
    element: (
      <RoutePermissionGuard permission="purchase.bill.view" message={PURCHASE_ACCESS_DENIED_MESSAGE}>
        <SupplierBillsPage />
      </RoutePermissionGuard>
    ),
  },
];
