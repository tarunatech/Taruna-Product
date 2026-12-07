import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, FileText, ShoppingBag, PackageCheck, Receipt, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatsCard } from '@/components/widgets/StatsCard';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { formatDashboardCurrency } from '@/features/dashboard/utils/tenantDashboardHelpers';
import { classifyDashboardApiError } from '@/utils/apiError';
import { usePurchaseDashboard } from '../hooks/usePurchaseDashboard';
import { usePurchaseOrders } from '../hooks/usePurchaseOrders';
import { useSupplierBills } from '../hooks/useSupplierBills';
import {
  PurchaseOrderStatusBadge,
  SupplierBillStatusBadge,
} from '../components/PurchaseBadges';
import {
  PurchaseOrderListItem,
  PurchaseSummarySection,
  SupplierBillListItem,
} from '../types/purchase.types';
import { formatPurchaseDate, formatPurchaseCurrency } from '../utils/formatters';

function resolvePurchaseSectionProps<T>(
  summaryLoading: boolean,
  summaryError: unknown,
  isSummaryError: boolean,
  section: PurchaseSummarySection<T> | undefined,
  pickValue: (metrics: T) => string | number,
  pickSubtitle: (metrics: T) => string | undefined
): {
  value: string | number | undefined;
  subtitle?: string;
  isLoading: boolean;
  isError: boolean;
  errorText?: string;
} {
  if (summaryLoading) {
    return { value: undefined, subtitle: '', isLoading: true, isError: false };
  }
  if (isSummaryError) {
    const classified = classifyDashboardApiError(summaryError);
    return {
      value: undefined,
      isLoading: false,
      isError: true,
      errorText: classified.shortLabel,
    };
  }
  if (!section || !section.isAccessible || section.availability !== 'available' || !section.metrics) {
    return {
      value: undefined,
      isLoading: false,
      isError: true,
      errorText: section?.availability === 'module_disabled' ? 'Module disabled' : 'Restricted',
    };
  }
  return {
    value: pickValue(section.metrics),
    subtitle: pickSubtitle(section.metrics),
    isLoading: false,
    isError: false,
  };
}

export const PurchaseDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();

  const canViewSuppliers = hasPermission('purchase.supplier.view');
  const canViewRequests = hasPermission('purchase.request.view');
  const canViewOrders = hasPermission('purchase.order.view');
  const canViewReceipts = hasPermission('purchase.receipt.view');
  const canViewBills = hasPermission('purchase.bill.view');
  const canViewAnyPurchase =
    canViewSuppliers || canViewRequests || canViewOrders || canViewReceipts || canViewBills;

  const summaryQuery = usePurchaseDashboard({
    enabled: !permissionsLoading && canViewAnyPurchase,
  });

  // Recent lists fetched strictly with limit: 5 only when corresponding permission exists
  const {
    data: ordersData,
    isLoading: ordersLoading,
    isError: ordersIsError,
    error: ordersError,
    refetch: refetchOrders,
  } = usePurchaseOrders({ page: 1, limit: 5 }, { enabled: !permissionsLoading && canViewOrders });

  const {
    data: billsData,
    isLoading: billsLoading,
    isError: billsIsError,
    error: billsError,
    refetch: refetchBills,
  } = useSupplierBills({ page: 1, limit: 5 }, { enabled: !permissionsLoading && canViewBills });

  if (permissionsLoading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Loading Purchase &amp; Procurement...
      </div>
    );
  }

  const sections = summaryQuery.data?.sections;
  const summaryErrorInfo = summaryQuery.isError
    ? classifyDashboardApiError(summaryQuery.error, 'Failed to load Purchase summary metrics.')
    : null;
  const ordersErrorInfo = ordersIsError
    ? classifyDashboardApiError(ordersError, 'Failed to load recent purchase orders.')
    : null;
  const billsErrorInfo = billsIsError
    ? classifyDashboardApiError(billsError, 'Failed to load recent supplier bills.')
    : null;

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
    { header: 'Due Date', render: (b) => formatPurchaseDate(b.dueDate) },
    { header: 'Total', render: (b) => formatPurchaseCurrency(b.totalAmount, b.currency) },
    { header: 'Status', render: (b) => <SupplierBillStatusBadge status={b.status} /> },
  ];

  const billsMetrics =
    sections?.bills.availability === 'available' ? sections.bills.metrics : null;

  const suppliersProps = resolvePurchaseSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.suppliers,
    (m) => m.totalSuppliers,
    () => 'Registered suppliers'
  );
  const requestsProps = resolvePurchaseSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.requests,
    (m) => m.submittedRequests,
    (m) => `${m.totalRequests} total requests`
  );
  const ordersProps = resolvePurchaseSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.orders,
    (m) => m.openOrders,
    (m) => `${m.totalOrders} total orders`
  );
  const receiptsProps = resolvePurchaseSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.receipts,
    (m) => m.totalReceipts,
    (m) => `${m.confirmedReceipts} confirmed`
  );
  const billsProps = resolvePurchaseSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.bills,
    (m) => m.unpaidBillsCount,
    (m) => `${m.overdueBillsCount} overdue • ${m.totalBills} total`
  );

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
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Purchase &amp; Procurement</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Manage suppliers, purchase requests, orders, goods receipts, and bills.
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
          {canViewReceipts && (
            <Button variant="secondary" onClick={() => navigate('/purchase/receipts')}>
              <PackageCheck size={15} /> Receipts
            </Button>
          )}
          {canViewBills && (
            <Button variant="primary" onClick={() => navigate('/purchase/bills')}>
              <Receipt size={15} /> Supplier Bills
            </Button>
          )}
        </div>
      </div>

      {summaryErrorInfo && (
        <div
          role="alert"
          style={{
            padding: '0.85rem 1rem',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
            {summaryErrorInfo.userMessage}
          </span>
          {summaryErrorInfo.canRetry && (
            <Button variant="secondary" size="sm" onClick={() => void summaryQuery.refetch()}>
              <RefreshCw size={13} /> Retry Summary
            </Button>
          )}
        </div>
      )}

      {/* KPI Cards (from SQL summary endpoint) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewSuppliers && (
          <StatsCard title="Total Suppliers" {...suppliersProps} icon={<Truck size={20} />} />
        )}
        {canViewRequests && (
          <StatsCard title="Submitted Requests" {...requestsProps} icon={<FileText size={20} />} />
        )}
        {canViewOrders && (
          <StatsCard title="Open Purchase Orders" {...ordersProps} icon={<ShoppingBag size={20} />} />
        )}
        {canViewReceipts && (
          <StatsCard title="Goods Receipts" {...receiptsProps} icon={<PackageCheck size={20} />} />
        )}
        {canViewBills && (
          <StatsCard title="Unpaid Supplier Bills" {...billsProps} icon={<Receipt size={20} />} />
        )}
      </div>

      {/* Payables by Currency Strip (strictly separated without USD fallback or FX mixing) */}
      {canViewBills &&
        billsMetrics &&
        (billsMetrics.outstandingByCurrency.length > 0 || billsMetrics.overdueByCurrency.length > 0) && (
          <Card style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                Supplier Payables by Currency
              </span>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {billsMetrics.overdueBillsCount} overdue bills • Separated by currency without FX conversion
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
              {billsMetrics.outstandingByCurrency.map((bucket) => {
                const overdueBucket = billsMetrics.overdueByCurrency.find(
                  (od) => od.currency === bucket.currency
                );
                return (
                  <div
                    key={bucket.currency}
                    style={{
                      padding: '0.5rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      fontSize: '0.82rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: '0.65rem',
                    }}
                  >
                    <strong>{bucket.currency}</strong>
                    <span>
                      Outstanding: {formatDashboardCurrency(bucket.amountDue, bucket.currency)} ({bucket.billCount})
                    </span>
                    {overdueBucket && (
                      <span style={{ color: 'var(--danger)', fontWeight: 600 }}>
                        Overdue: {formatDashboardCurrency(overdueBucket.amountDue, bucket.currency)} ({overdueBucket.billCount})
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

      {/* Recent Orders & Bills */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewOrders && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Recent Purchase Orders</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/purchase/orders')}>
                View All →
              </Button>
            </div>
            {ordersErrorInfo ? (
              <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
                  {ordersErrorInfo.userMessage}
                </span>
                {ordersErrorInfo.canRetry && (
                  <Button variant="secondary" size="sm" onClick={() => void refetchOrders()}>
                    <RefreshCw size={12} /> Retry
                  </Button>
                )}
              </div>
            ) : (
              <DataTable
                columns={orderColumns}
                data={ordersData?.items || []}
                isLoading={ordersLoading}
                emptyMessage="No purchase orders yet."
              />
            )}
          </Card>
        )}

        {canViewBills && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Recent Supplier Bills</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/purchase/bills')}>
                View All →
              </Button>
            </div>
            {billsErrorInfo ? (
              <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
                  {billsErrorInfo.userMessage}
                </span>
                {billsErrorInfo.canRetry && (
                  <Button variant="secondary" size="sm" onClick={() => void refetchBills()}>
                    <RefreshCw size={12} /> Retry
                  </Button>
                )}
              </div>
            ) : (
              <DataTable
                columns={billColumns}
                data={billsData?.items || []}
                isLoading={billsLoading}
                emptyMessage="No supplier bills yet."
              />
            )}
          </Card>
        )}
      </div>
    </div>
  );
};
