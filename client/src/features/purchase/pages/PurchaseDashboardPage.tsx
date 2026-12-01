import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, FileText, ShoppingBag, PackageCheck, Receipt } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatsCard } from '@/components/widgets/StatsCard';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useSuppliers } from '../hooks/useSuppliers';
import { usePurchaseRequests } from '../hooks/usePurchaseRequests';
import { usePurchaseOrders } from '../hooks/usePurchaseOrders';
import { useReceipts } from '../hooks/useReceipts';
import { useSupplierBills } from '../hooks/useSupplierBills';
import {
  PurchaseOrderStatusBadge,
  SupplierBillStatusBadge,
} from '../components/PurchaseBadges';
import { PurchaseOrderListItem, SupplierBillListItem } from '../types/purchase.types';
import { formatPurchaseDate, formatPurchaseCurrency } from '../utils/formatters';

export const PurchaseDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  const canViewSuppliers = hasPermission('purchase.supplier.view');
  const canViewRequests = hasPermission('purchase.request.view');
  const canViewOrders = hasPermission('purchase.order.view');
  const canViewReceipts = hasPermission('purchase.receipt.view');
  const canViewBills = hasPermission('purchase.bill.view');

  const { data: suppliersData } = useSuppliers(
    { page: 1, limit: 1 },
    { enabled: canViewSuppliers }
  );
  const { data: submittedRequestsData } = usePurchaseRequests(
    { page: 1, limit: 1, status: 'SUBMITTED' },
    { enabled: canViewRequests }
  );
  const { data: ordersData, isLoading: ordersLoading } = usePurchaseOrders(
    { page: 1, limit: 5 },
    { enabled: canViewOrders }
  );
  const { data: receiptsData } = useReceipts(
    { page: 1, limit: 1 },
    { enabled: canViewReceipts }
  );
  const { data: billsData, isLoading: billsLoading } = useSupplierBills(
    { page: 1, limit: 5 },
    { enabled: canViewBills }
  );

  const orderColumns: Column<PurchaseOrderListItem>[] = [
    {
      header: 'Order #',
      render: (o) => <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{o.orderNumber}</span>,
    },
    { header: 'Supplier', render: (o) => o.supplierName || '—' },
    { header: 'Date', render: (o) => formatPurchaseDate(o.orderDate) },
    { header: 'Total', render: (o) => formatPurchaseCurrency(o.totalAmount, o.currency) },
    { header: 'Status', render: (o) => <PurchaseOrderStatusBadge status={o.status} /> },
  ];

  const billColumns: Column<SupplierBillListItem>[] = [
    {
      header: 'Bill #',
      render: (b) => <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{b.billNumber}</span>,
    },
    { header: 'Supplier', render: (b) => b.supplierName || '—' },
    { header: 'Due', render: (b) => formatPurchaseCurrency(b.amountDue, b.currency) },
    { header: 'Status', render: (b) => <SupplierBillStatusBadge status={b.status} /> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Purchase Management</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Procurement overview across suppliers, requisitions, orders, receipts, and bills.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {canViewSuppliers && (
            <Button variant="secondary" onClick={() => navigate('/purchase/suppliers')}>
              <Truck size={15} /> Suppliers
            </Button>
          )}
          {canViewRequests && (
            <Button variant="secondary" onClick={() => navigate('/purchase/requests')}>
              <FileText size={15} /> Requests
            </Button>
          )}
          {canViewOrders && (
            <Button variant="secondary" onClick={() => navigate('/purchase/orders')}>
              <ShoppingBag size={15} /> Orders
            </Button>
          )}
          {canViewBills && (
            <Button variant="secondary" onClick={() => navigate('/purchase/bills')}>
              <Receipt size={15} /> Bills
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewSuppliers && (
          <StatsCard
            title="Total Suppliers"
            value={String(suppliersData?.pagination?.total ?? 0)}
            icon={<Truck size={20} />}
          />
        )}
        {canViewRequests && (
          <StatsCard
            title="Submitted Requests"
            value={String(submittedRequestsData?.pagination?.total ?? 0)}
            icon={<FileText size={20} />}
          />
        )}
        {canViewOrders && (
          <StatsCard
            title="Purchase Orders"
            value={String(ordersData?.pagination?.total ?? 0)}
            icon={<ShoppingBag size={20} />}
          />
        )}
        {canViewReceipts && (
          <StatsCard
            title="Goods Receipts"
            value={String(receiptsData?.pagination?.total ?? 0)}
            icon={<PackageCheck size={20} />}
          />
        )}
        {canViewBills && (
          <StatsCard
            title="Supplier Bills"
            value={String(billsData?.pagination?.total ?? 0)}
            icon={<Receipt size={20} />}
          />
        )}
      </div>

      {/* Recent Orders & Bills */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewOrders && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Recent Purchase Orders</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/purchase/orders')}>
                View All →
              </Button>
            </div>
            <DataTable
              columns={orderColumns}
              data={ordersData?.items || []}
              isLoading={ordersLoading}
              emptyMessage="No purchase orders yet."
            />
          </Card>
        )}

        {canViewBills && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Recent Supplier Bills</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/purchase/bills')}>
                View All →
              </Button>
            </div>
            <DataTable
              columns={billColumns}
              data={billsData?.items || []}
              isLoading={billsLoading}
              emptyMessage="No supplier bills yet."
            />
          </Card>
        )}
      </div>
    </div>
  );
};
