import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  FileText,
  ShoppingCart,
  Receipt,
  CreditCard,
  AlertCircle,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useSalesDashboard } from '../hooks/useSales';
import {
  SalesOrderStatusBadge,
  InvoiceStatusBadge,
  PaymentStatusBadge,
} from '../components/SalesBadges';
import { formatSalesCurrency, formatSalesDate } from '../utils/formatters';

export const SalesDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    customersData,
    quotationsData,
    ordersData,
    invoicesData,
    paymentsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useSalesDashboard();

  if (isLoading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Loading Sales Command Center...
      </div>
    );
  }

  if (isError) {
    return (
      <Card style={{ padding: '2rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--danger)', marginBottom: '1rem' }}>
          Failed to load Sales metrics:{' '}
          {(error as any)?.response?.data?.message || (error as Error)?.message}
        </p>
        <Button onClick={refetch}>Retry</Button>
      </Card>
    );
  }

  const customers = customersData?.items || [];
  const quotations = quotationsData?.items || [];
  const orders = ordersData?.items || [];
  const invoices = invoicesData?.items || [];
  const payments = paymentsData?.items || [];

  const totalCustomers = customersData?.pagination?.total ?? customers.length;
  const totalQuotations = quotationsData?.pagination?.total ?? quotations.length;
  const activeOrders = orders.filter((o) => o.status !== 'CANCELLED').length;

  const totalInvoicedAmount = invoices
    .filter((inv) => inv.status !== 'CANCELLED')
    .reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);

  const outstandingAmount = invoices
    .filter((inv) => inv.status !== 'CANCELLED' && inv.status !== 'PAID')
    .reduce((sum, inv) => sum + Number(inv.amountDue || 0), 0);

  const totalPaymentsReceived = payments
    .filter((p) => p.status === 'COMPLETED')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const quotationStatusCounts = quotations.reduce<Record<string, number>>((acc, q) => {
    acc[q.status] = (acc[q.status] || 0) + 1;
    return acc;
  }, {});

  const orderStatusCounts = orders.reduce<Record<string, number>>((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});

  const kpiCards = [
    {
      label: 'Total Customers',
      value: totalCustomers.toString(),
      sub: 'Registered billing accounts',
      bg: 'var(--kpi-pink)',
      icon: Users,
      iconColor: '#9D4E65',
      path: '/sales/customers',
    },
    {
      label: 'Total Quotations',
      value: totalQuotations.toString(),
      sub: `${quotationStatusCounts['ACCEPTED'] || 0} accepted quotes`,
      bg: 'var(--kpi-yellow)',
      icon: FileText,
      iconColor: '#B45309',
      path: '/sales/quotations',
    },
    {
      label: 'Active Orders',
      value: activeOrders.toString(),
      sub: 'Non-cancelled sales orders',
      bg: 'var(--kpi-blue)',
      icon: ShoppingCart,
      iconColor: '#0369A1',
      path: '/sales/orders',
    },
    {
      label: 'Total Invoiced',
      value: formatSalesCurrency(totalInvoicedAmount),
      sub: `${invoices.length} invoices loaded`,
      bg: 'var(--kpi-lime)',
      icon: Receipt,
      iconColor: '#4D7C0F',
      path: '/sales/invoices',
    },
    {
      label: 'Outstanding Due',
      value: formatSalesCurrency(outstandingAmount),
      sub: 'Unpaid invoice balance',
      bg: 'var(--kpi-lavender)',
      icon: AlertCircle,
      iconColor: '#4338CA',
      path: '/sales/invoices',
    },
    {
      label: 'Payments Received',
      value: formatSalesCurrency(totalPaymentsReceived),
      sub: 'Completed collections',
      bg: 'var(--kpi-purple)',
      icon: CreditCard,
      iconColor: '#7451A6',
      path: '/sales/payments',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Page Header */}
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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Sales Command Center
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Customer accounts, quote-to-order pipeline, invoicing, and payment collections.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <RequirePermission permission="sales.customer.create">
            <Button variant="secondary" size="sm" onClick={() => navigate('/sales/customers')}>
              <Plus size={14} /> Customers
            </Button>
          </RequirePermission>
          <RequirePermission permission="sales.order.create">
            <Button size="sm" onClick={() => navigate('/sales/quotations')}>
              <Plus size={14} /> Quotations
            </Button>
          </RequirePermission>
        </div>
      </div>

      {/* 6 Pastel KPI Cards */}
      <div className="crm-kpi-grid">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              onClick={() => navigate(kpi.path)}
              style={{
                backgroundColor: kpi.bg,
                borderRadius: 'var(--radius-lg)',
                padding: '1rem 1.05rem',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.55rem',
                border: '1px solid rgba(0, 0, 0, 0.04)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#4B5563' }}>
                  {kpi.label}
                </span>
                <Icon size={15} color={kpi.iconColor} />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 700, color: '#1F2937' }}>
                {kpi.value}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#6B7280' }}>{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Middle Row: Status Distributions */}
      <div className="crm-middle-grid">
        <Card style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Sales Order Status Distribution</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Fulfillment progression across recent orders
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/sales/orders')}>
              View all <ArrowRight size={13} />
            </Button>
          </div>

          {orders.length === 0 ? (
            <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              No sales orders recorded yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {Object.entries(orderStatusCounts).map(([status, count]) => {
                const pct = Math.round((count / orders.length) * 100);
                return (
                  <div key={status} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                      <span style={{ fontWeight: 500 }}>{status}</span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div style={{ height: '7px', borderRadius: '999px', backgroundColor: 'var(--bg-card)', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          backgroundColor: 'var(--primary)',
                          borderRadius: '999px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Quotation Breakdown</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Proposal status mix
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/sales/quotations')}>
              Manage <ArrowRight size={13} />
            </Button>
          </div>

          {quotations.length === 0 ? (
            <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              No quotations recorded yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {Object.entries(quotationStatusCounts).map(([status, count]) => (
                <div
                  key={status}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: 'var(--bg-card)',
                    fontSize: '0.84rem',
                  }}
                >
                  <span style={{ fontWeight: 500 }}>{status}</span>
                  <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{count}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Row: Recent Orders, Invoices, Payments */}
      <div className="crm-bottom-grid">
        <Card style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Recent Invoices</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/sales/invoices')}>
              View all <ArrowRight size={13} />
            </Button>
          </div>

          {invoices.length === 0 ? (
            <div style={{ padding: '1.75rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              No invoices created yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {invoices.slice(0, 5).map((inv) => (
                <div
                  key={inv.id}
                  onClick={() => navigate('/sales/invoices')}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0.75rem',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.84rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{inv.invoiceNumber}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {inv.customerName || 'Customer'} • Due {formatSalesDate(inv.dueDate)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontWeight: 600 }}>
                      {formatSalesCurrency(inv.totalAmount, inv.currency)}
                    </span>
                    <InvoiceStatusBadge status={inv.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Recent Orders & Payments</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/sales/payments')}>
              Payments <ArrowRight size={13} />
            </Button>
          </div>

          {orders.length === 0 && payments.length === 0 ? (
            <div style={{ padding: '1.75rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              No recent order or payment activity.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {orders.slice(0, 3).map((ord) => (
                <div
                  key={ord.id}
                  onClick={() => navigate('/sales/orders')}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.6rem 0.75rem',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.84rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{ord.orderNumber}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {ord.customerName || 'Order'} • {formatSalesDate(ord.orderDate)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <span style={{ fontWeight: 600 }}>
                      {formatSalesCurrency(ord.totalAmount, ord.currency)}
                    </span>
                    <SalesOrderStatusBadge status={ord.status} />
                  </div>
                </div>
              ))}
              {payments.slice(0, 2).map((pay) => (
                <div
                  key={pay.id}
                  onClick={() => navigate('/sales/payments')}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.6rem 0.75rem',
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.84rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{pay.paymentNumber}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Payment • {formatSalesDate(pay.paymentDate)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <span style={{ fontWeight: 600, color: 'var(--success)' }}>
                      {formatSalesCurrency(pay.amount, pay.currency)}
                    </span>
                    <PaymentStatusBadge status={pay.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
