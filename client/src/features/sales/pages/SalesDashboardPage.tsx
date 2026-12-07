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
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import {
  formatDashboardCurrency,
  resolveCurrencyAggregateDisplay,
} from '@/features/dashboard/utils/tenantDashboardHelpers';
import { useSalesDashboard } from '../hooks/useSales';
import {
  SalesOrderStatusBadge,
  InvoiceStatusBadge,
  PaymentStatusBadge,
} from '../components/SalesBadges';
import { formatSalesCurrency, formatSalesDate } from '../utils/formatters';
import type { SalesSummarySectionAvailability } from '../types/sales.types';
import { classifyDashboardApiError, type ClassifiedDashboardError } from '@/utils/apiError';
import {
  extractSalesErrorMessage,
  isSalesForbiddenError,
  resolveSalesDashboardPermissions,
  type SalesResourceLoadState,
} from '../utils/salesDashboardHelpers';

interface SalesKpiCardConfig {
  key: string;
  label: string;
  value: string;
  sub: string;
  bg: string;
  icon: LucideIcon;
  iconColor: string;
  path: string;
  state: SalesResourceLoadState;
  onRetry: () => void;
}

function mapSummarySectionToState(
  queryState: SalesResourceLoadState,
  availability?: SalesSummarySectionAvailability
): SalesResourceLoadState {
  if (queryState === 'loading' || queryState === 'error' || queryState === 'forbidden' || queryState === 'disabled') {
    return queryState;
  }
  if (!availability) return 'loading';
  if (availability === 'available') return 'ready';
  if (availability === 'permission_denied') return 'forbidden';
  return 'forbidden';
}

function availabilityNoticeText(availability?: SalesSummarySectionAvailability): string {
  if (availability === 'module_disabled') return 'Sales module is disabled on the current subscription.';
  if (availability === 'workspace_restricted') return 'Workspace access is currently restricted.';
  return 'You do not have permission to view this section.';
}

function renderSectionFeedback(
  state: SalesResourceLoadState,
  resourceLabel: string,
  error: unknown,
  onRetry: () => void,
  availability?: SalesSummarySectionAvailability
) {
  if (state === 'loading') {
    return (
      <div style={{ padding: '1.75rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
        Loading {resourceLabel}...
      </div>
    );
  }

  if (state === 'forbidden') {
    return (
      <div style={{ padding: '1.5rem 0.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
        {availability ? availabilityNoticeText(availability) : `You do not have permission to view ${resourceLabel}.`}
      </div>
    );
  }

  if (state === 'error') {
    const classified: ClassifiedDashboardError = classifyDashboardApiError(
      error,
      `Failed to load ${resourceLabel}.`
    );
    return (
      <div
        role="alert"
        style={{
          padding: '1.25rem 0.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
          borderRadius: '8px',
          backgroundColor: 'var(--bg-card)',
        }}
      >
        <div style={{ fontSize: '0.83rem', color: 'var(--danger)' }}>
          {classified.userMessage}
        </div>
        {classified.canRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw size={13} /> Retry
          </Button>
        )}
      </div>
    );
  }

  return null;
}

export const SalesDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const permissions = resolveSalesDashboardPermissions(hasPermission);

  const {
    summary,
    summaryQuery,
    orders,
    invoices,
    payments,
  } = useSalesDashboard(permissions);

  if (permissionsLoading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Loading Sales Command Center...
      </div>
    );
  }

  const ordersList = orders.data?.items || [];
  const invoicesList = invoices.data?.items || [];
  const paymentsList = payments.data?.items || [];

  const customersSection = summary?.sections.customers;
  const quotationsSection = summary?.sections.quotations;
  const ordersSection = summary?.sections.orders;
  const invoicesSection = summary?.sections.invoices;
  const paymentsSection = summary?.sections.payments;

  const customersState = mapSummarySectionToState(summaryQuery.state, customersSection?.availability);
  const quotationsState = mapSummarySectionToState(summaryQuery.state, quotationsSection?.availability);
  const ordersSummaryState = mapSummarySectionToState(summaryQuery.state, ordersSection?.availability);
  const invoicesSummaryState = mapSummarySectionToState(summaryQuery.state, invoicesSection?.availability);
  const paymentsSummaryState = mapSummarySectionToState(summaryQuery.state, paymentsSection?.availability);

  const resolveStateValue = (
    state: SalesResourceLoadState,
    readyValue: string,
    availability?: SalesSummarySectionAvailability
  ) => {
    if (state === 'loading') return 'Loading...';
    if (state === 'forbidden') {
      if (availability === 'module_disabled') return 'Module disabled';
      if (availability === 'workspace_restricted') return 'Restricted';
      return 'Restricted';
    }
    if (state === 'error') return 'Unavailable';
    return readyValue;
  };

  const retrySummary = () => {
    void summaryQuery.refetch();
  };

  const invoicedDisplay = resolveCurrencyAggregateDisplay({
    hasMixedCurrencies: Boolean(invoicesSection?.metrics?.hasMixedInvoicedCurrencies),
    scalarAmount: invoicesSection?.metrics?.totalInvoicedAmount ?? 0,
    buckets: invoicesSection?.metrics?.totalInvoicedByCurrency ?? [],
    emptyLabel: formatDashboardCurrency(0, undefined),
  });

  const outstandingDisplay = resolveCurrencyAggregateDisplay({
    hasMixedCurrencies: Boolean(invoicesSection?.metrics?.hasMixedOutstandingCurrencies),
    scalarAmount: invoicesSection?.metrics?.outstandingAmount ?? 0,
    buckets: invoicesSection?.metrics?.outstandingByCurrency ?? [],
    emptyLabel: formatDashboardCurrency(0, undefined),
  });

  const paymentsDisplay = resolveCurrencyAggregateDisplay({
    hasMixedCurrencies: Boolean(paymentsSection?.metrics?.hasMixedCurrencies),
    scalarAmount: paymentsSection?.metrics?.paymentsReceivedAmount ?? 0,
    buckets: paymentsSection?.metrics?.paymentsReceivedByCurrency ?? [],
    emptyLabel: formatDashboardCurrency(0, undefined),
  });

  const formatBucketSubtitle = (
    buckets: Array<{ currency: string }>,
    pickAmount: (bucket: any) => number,
    fallbackSub: string
  ): string => {
    if (buckets.length <= 1) return fallbackSub;
    return buckets
      .map((bucket) => `${bucket.currency}: ${formatDashboardCurrency(pickAmount(bucket), bucket.currency)}`)
      .join(' • ');
  };

  const kpiCards: SalesKpiCardConfig[] = [];

  if (permissions.customers) {
    const metrics = customersSection?.metrics;
    kpiCards.push({
      key: 'customers',
      label: 'Total Customers',
      value: resolveStateValue(
        customersState,
        String(metrics?.totalCustomers ?? 0),
        customersSection?.availability
      ),
      sub:
        customersState === 'error'
          ? extractSalesErrorMessage(summaryQuery.error)
          : customersState === 'forbidden'
            ? availabilityNoticeText(customersSection?.availability)
            : 'Registered billing accounts',
      bg: 'var(--kpi-pink)',
      icon: Users,
      iconColor: '#9D4E65',
      path: '/sales/customers',
      state: customersState,
      onRetry: retrySummary,
    });
  }

  if (permissions.quotations) {
    const metrics = quotationsSection?.metrics;
    kpiCards.push({
      key: 'quotations',
      label: 'Total Quotations',
      value: resolveStateValue(
        quotationsState,
        String(metrics?.totalQuotations ?? 0),
        quotationsSection?.availability
      ),
      sub:
        quotationsState === 'error'
          ? extractSalesErrorMessage(summaryQuery.error)
          : quotationsState === 'forbidden'
            ? availabilityNoticeText(quotationsSection?.availability)
            : `${metrics?.acceptedQuotations ?? 0} accepted quotes`,
      bg: 'var(--kpi-yellow)',
      icon: FileText,
      iconColor: '#B45309',
      path: '/sales/quotations',
      state: quotationsState,
      onRetry: retrySummary,
    });
  }

  if (permissions.orders) {
    const metrics = ordersSection?.metrics;
    kpiCards.push({
      key: 'orders',
      label: 'Open Sales Orders',
      value: resolveStateValue(
        ordersSummaryState,
        String(metrics?.openOrders ?? 0),
        ordersSection?.availability
      ),
      sub:
        ordersSummaryState === 'error'
          ? extractSalesErrorMessage(summaryQuery.error)
          : ordersSummaryState === 'forbidden'
            ? availabilityNoticeText(ordersSection?.availability)
            : `${metrics?.totalOrders ?? 0} total orders (excl. delivered & cancelled)`,
      bg: 'var(--kpi-blue)',
      icon: ShoppingCart,
      iconColor: '#0369A1',
      path: '/sales/orders',
      state: ordersSummaryState,
      onRetry: retrySummary,
    });
  }

  if (permissions.invoices) {
    const metrics = invoicesSection?.metrics;
    kpiCards.push(
      {
        key: 'invoiced',
        label: 'Total Invoiced',
        value: resolveStateValue(
          invoicesSummaryState,
          invoicedDisplay.primaryValue,
          invoicesSection?.availability
        ),
        sub:
          invoicesSummaryState === 'error'
            ? extractSalesErrorMessage(summaryQuery.error)
            : invoicesSummaryState === 'forbidden'
              ? availabilityNoticeText(invoicesSection?.availability)
              : formatBucketSubtitle(
                  invoicedDisplay.buckets,
                  (b) => b.totalAmount,
                  `${metrics?.invoicedInvoicesCount ?? 0} issued/settled invoices`
                ),
        bg: 'var(--kpi-lime)',
        icon: Receipt,
        iconColor: '#4D7C0F',
        path: '/sales/invoices',
        state: invoicesSummaryState,
        onRetry: retrySummary,
      },
      {
        key: 'outstanding',
        label: 'Outstanding Due',
        value: resolveStateValue(
          invoicesSummaryState,
          outstandingDisplay.primaryValue,
          invoicesSection?.availability
        ),
        sub:
          invoicesSummaryState === 'error'
            ? extractSalesErrorMessage(summaryQuery.error)
            : invoicesSummaryState === 'forbidden'
              ? availabilityNoticeText(invoicesSection?.availability)
              : formatBucketSubtitle(
                  outstandingDisplay.buckets,
                  (b) => b.amountDue,
                  `${metrics?.unpaidInvoicesCount ?? 0} unpaid SENT/OVERDUE invoices`
                ),
        bg: 'var(--kpi-lavender)',
        icon: AlertCircle,
        iconColor: '#4338CA',
        path: '/sales/invoices',
        state: invoicesSummaryState,
        onRetry: retrySummary,
      }
    );
  }

  if (permissions.payments) {
    const metrics = paymentsSection?.metrics;
    kpiCards.push({
      key: 'payments',
      label: 'Payments Received',
      value: resolveStateValue(
        paymentsSummaryState,
        paymentsDisplay.primaryValue,
        paymentsSection?.availability
      ),
      sub:
        paymentsSummaryState === 'error'
          ? extractSalesErrorMessage(summaryQuery.error)
          : paymentsSummaryState === 'forbidden'
            ? availabilityNoticeText(paymentsSection?.availability)
            : formatBucketSubtitle(
                paymentsDisplay.buckets,
                (b) => b.amountReceived,
                `${metrics?.completedPaymentsCount ?? 0} completed collections`
              ),
      bg: 'var(--kpi-purple)',
      icon: CreditCard,
      iconColor: '#7451A6',
      path: '/sales/payments',
      state: paymentsSummaryState,
      onRetry: retrySummary,
    });
  }

  const orderStatusEntries = Object.entries(ordersSection?.metrics?.statusDistribution ?? {});
  const totalOrdersCount = ordersSection?.metrics?.totalOrders ?? 0;
  const quotationStatusEntries = Object.entries(quotationsSection?.metrics?.statusDistribution ?? {});

  const summaryDeniedByServer = summaryQuery.isError && isSalesForbiddenError(summaryQuery.error);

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
          <h1 style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Sales Command Center
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: '0.2rem' }}>
            Customer accounts, quotations, orders, invoicing, and payment collections
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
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

      {summaryQuery.isError && !summaryDeniedByServer && (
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
            Failed to load Sales summary metrics: {extractSalesErrorMessage(summaryQuery.error)}
          </span>
          <Button variant="secondary" size="sm" onClick={retrySummary}>
            <RefreshCw size={13} /> Retry Summary
          </Button>
        </div>
      )}

      {/* Authorized KPI Cards */}
      {kpiCards.length > 0 && (
        <div className="crm-kpi-grid">
          {kpiCards.map((kpi) => {
            const Icon = kpi.icon;
            const canNavigateCard = kpi.state !== 'forbidden';
            const compactValue = [
              'Mixed currencies',
              'Unavailable',
              'Restricted',
              'Module disabled',
              'Loading...',
            ].includes(kpi.value);

            return (
              <div
                key={kpi.key}
                style={{
                  backgroundColor: kpi.bg,
                  borderRadius: 'var(--radius-lg)',
                  padding: '1rem 1.05rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.55rem',
                  border: '1px solid rgba(0, 0, 0, 0.04)',
                }}
              >
                {canNavigateCard ? (
                  <button
                    type="button"
                    className="dashboard-interactive-card"
                    onClick={() => navigate(kpi.path)}
                    aria-label={`${kpi.label}: ${kpi.value}. Open section`}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      margin: 0,
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      width: '100%',
                      borderRadius: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#4B5563' }}>
                        {kpi.label}
                      </span>
                      <Icon size={15} color={kpi.iconColor} />
                    </div>
                    <div
                      style={{
                        fontSize: compactValue ? '1.1rem' : '1.45rem',
                        fontWeight: 700,
                        color: '#1F2937',
                      }}
                    >
                      {kpi.value}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#6B7280' }}>{kpi.sub}</div>
                  </button>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#4B5563' }}>
                        {kpi.label}
                      </span>
                      <Icon size={15} color={kpi.iconColor} />
                    </div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1F2937' }}>{kpi.value}</div>
                    <div style={{ fontSize: '0.72rem', color: '#6B7280' }}>{kpi.sub}</div>
                  </div>
                )}

                {kpi.state === 'error' && (
                  <Button variant="secondary" size="sm" onClick={kpi.onRetry}>
                    <RefreshCw size={12} /> Retry
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Middle Row: Status Distributions (from full SQL aggregation) */}
      {(permissions.orders || permissions.quotations) && (
        <div className="crm-middle-grid">
          {permissions.orders && (
            <Card style={{ padding: '1.15rem 1.25rem', minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Sales Order Status Distribution</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {ordersSummaryState === 'ready'
                      ? `All ${totalOrdersCount} organization orders`
                      : 'Fulfillment progression across sales orders'}
                  </p>
                </div>
                {ordersSummaryState !== 'forbidden' && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('/sales/orders')}>
                    View all <ArrowRight size={13} />
                  </Button>
                )}
              </div>

              {renderSectionFeedback(
                ordersSummaryState,
                'sales order summary',
                summaryQuery.error,
                retrySummary,
                ordersSection?.availability
              ) ||
                (orderStatusEntries.length === 0 ? (
                  <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    No sales orders recorded yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {orderStatusEntries.map(([status, count]) => {
                      const pct = totalOrdersCount > 0 ? Math.round((count / totalOrdersCount) * 100) : 0;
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
                ))}
            </Card>
          )}

          {permissions.quotations && (
            <Card style={{ padding: '1.15rem 1.25rem', minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Quotation Breakdown</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {quotationsState === 'ready'
                      ? `All ${quotationsSection?.metrics?.totalQuotations ?? 0} organization quotations`
                      : 'Proposal status mix'}
                  </p>
                </div>
                {quotationsState !== 'forbidden' && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('/sales/quotations')}>
                    Manage <ArrowRight size={13} />
                  </Button>
                )}
              </div>

              {renderSectionFeedback(
                quotationsState,
                'quotation summary',
                summaryQuery.error,
                retrySummary,
                quotationsSection?.availability
              ) ||
                (quotationStatusEntries.length === 0 ? (
                  <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    No quotations recorded yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {quotationStatusEntries.map(([status, count]) => (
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
                ))}
            </Card>
          )}
        </div>
      )}

      {/* Bottom Row: Recent Invoices & Orders/Payments (limit: 5 lists) */}
      {(permissions.invoices || permissions.orders || permissions.payments) && (
        <div className="crm-bottom-grid">
          {permissions.invoices && (
            <Card style={{ padding: '1.15rem 1.25rem', minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Recent Invoices</h3>
                {invoices.state !== 'forbidden' && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('/sales/invoices')}>
                    View all <ArrowRight size={13} />
                  </Button>
                )}
              </div>

              {renderSectionFeedback(invoices.state, 'recent invoices', invoices.error, () => {
                void invoices.refetch();
              }) ||
                (invoicesList.length === 0 ? (
                  <div style={{ padding: '1.75rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    No invoices created yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {invoicesList.slice(0, 5).map((inv) => (
                      <button
                        key={inv.id}
                        type="button"
                        className="dashboard-interactive-row"
                        onClick={() => navigate('/sales/invoices')}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          backgroundColor: 'transparent',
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
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{inv.invoiceNumber}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            {inv.customerName || 'Customer'} • Due {formatSalesDate(inv.dueDate)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {formatSalesCurrency(inv.totalAmount, inv.currency)}
                          </span>
                          <InvoiceStatusBadge status={inv.status} />
                        </div>
                      </button>
                    ))}
                  </div>
                ))}
            </Card>
          )}

          {(permissions.orders || permissions.payments) && (
            <Card style={{ padding: '1.15rem 1.25rem', minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Recent Orders & Payments</h3>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  {permissions.orders && orders.state !== 'forbidden' && (
                    <Button variant="ghost" size="sm" onClick={() => navigate('/sales/orders')}>
                      Orders <ArrowRight size={13} />
                    </Button>
                  )}
                  {permissions.payments && payments.state !== 'forbidden' && (
                    <Button variant="ghost" size="sm" onClick={() => navigate('/sales/payments')}>
                      Payments <ArrowRight size={13} />
                    </Button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {permissions.orders &&
                  (renderSectionFeedback(orders.state, 'recent orders', orders.error, () => {
                    void orders.refetch();
                  }) ||
                    ordersList.slice(0, 3).map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        className="dashboard-interactive-row"
                        onClick={() => navigate('/sales/orders')}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          backgroundColor: 'transparent',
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
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{ord.orderNumber}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {ord.customerName || 'Order'} • {formatSalesDate(ord.orderDate)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {formatSalesCurrency(ord.totalAmount, ord.currency)}
                          </span>
                          <SalesOrderStatusBadge status={ord.status} />
                        </div>
                      </button>
                    )))}

                {permissions.payments &&
                  (renderSectionFeedback(payments.state, 'recent payments', payments.error, () => {
                    void payments.refetch();
                  }) ||
                    paymentsList.slice(0, 2).map((pay) => (
                      <button
                        key={pay.id}
                        type="button"
                        className="dashboard-interactive-row"
                        onClick={() => navigate('/sales/payments')}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          border: 'none',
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
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{pay.paymentNumber}</div>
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
                      </button>
                    )))}

                {(!permissions.orders || (orders.state === 'ready' && ordersList.length === 0)) &&
                  (!permissions.payments || (payments.state === 'ready' && paymentsList.length === 0)) && (
                    <div style={{ padding: '1.75rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                      No recent order or payment activity.
                    </div>
                  )}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
