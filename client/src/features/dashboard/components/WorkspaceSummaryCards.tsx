import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  TrendingUp,
  ShoppingBag,
  UserCheck,
  Users,
  ArrowUpRight,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { ROUTES } from '@/constants/routes';
import type { CRMDashboardMetrics } from '@/features/crm/types/crm.types';
import { extractApiError } from '@/utils/apiError';
import type { TenantDashboardSummaryDto } from '../types/dashboard.types';
import {
  formatDashboardCurrency,
  resolveCurrencyAggregateDisplay,
} from '../utils/tenantDashboardHelpers';

interface WorkspaceSummaryCardsProps {
  summary?: TenantDashboardSummaryDto;
  isSummaryLoading: boolean;
  isSummaryError: boolean;
  summaryError: unknown;
  onRetrySummary: () => void;
  showCrmCard: boolean;
  crmData?: CRMDashboardMetrics;
  isCrmLoading: boolean;
  isCrmError: boolean;
  crmError: unknown;
  onRetryCrm: () => void;
  crmTargetPath: string | null;
  salesTargetPath: string | null;
  purchaseTargetPath: string | null;
  hrTargetPath: string | null;
}

const MetricStatLine: React.FC<{ label: string; value: string | number; sub?: string }> = ({
  label,
  value,
  sub,
}) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: '0.5rem',
      padding: '0.45rem 0',
      borderBottom: '1px solid var(--border-color)',
    }}
  >
    <div>
      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{label}</div>
      {sub && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{sub}</div>}
    </div>
    <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
  </div>
);

const CurrencyBucketList: React.FC<{
  items: Array<{ currency: string; amount: number; countLabel?: string }>;
}> = ({ items }) => {
  if (items.length === 0) return null;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.4rem',
        marginTop: '0.45rem',
      }}
    >
      {items.map((item) => (
        <span
          key={item.currency}
          style={{
            fontSize: '0.74rem',
            fontWeight: 600,
            padding: '0.2rem 0.5rem',
            borderRadius: '6px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            color: item.currency === 'UNKNOWN' ? '#C2410C' : '#0F766E',
          }}
        >
          {item.currency}: {formatDashboardCurrency(item.amount, item.currency)}
          {item.countLabel ? ` (${item.countLabel})` : ''}
        </span>
      ))}
    </div>
  );
};

export const WorkspaceSummaryCards: React.FC<WorkspaceSummaryCardsProps> = ({
  summary,
  isSummaryLoading,
  isSummaryError,
  summaryError,
  onRetrySummary,
  showCrmCard,
  crmData,
  isCrmLoading,
  isCrmError,
  crmError,
  onRetryCrm,
  crmTargetPath,
  salesTargetPath,
  purchaseTargetPath,
  hrTargetPath,
}) => {
  const navigate = useNavigate();

  const salesSection = summary?.modules.sales;
  const purchaseSection = summary?.modules.purchase;
  const hrSection = summary?.modules.hr;
  const teamSection = summary?.team;

  const showSales = salesSection?.availability === 'available' && Boolean(salesSection.metrics);
  const showPurchase =
    purchaseSection?.availability === 'available' && Boolean(purchaseSection.metrics);
  const showHr = hrSection?.availability === 'available' && Boolean(hrSection.metrics);
  const showTeam = teamSection?.availability === 'available' && Boolean(teamSection.metrics);

  if (isSummaryLoading && !summary && !showCrmCard) {
    return (
      <Card style={{ padding: '1.25rem' }}>
        <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Loading workspace metrics...
        </div>
      </Card>
    );
  }

  if (isSummaryError) {
    return (
      <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <FeedbackAlert
          variant="error"
          title="Unable to load workspace summary metrics"
          message={extractApiError(summaryError, 'Failed to fetch dashboard summary metrics.').message}
        />
        <div>
          <Button type="button" size="sm" variant="secondary" onClick={onRetrySummary}>
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const hasAnyDomainMetrics = showCrmCard || showSales || showPurchase || showHr || showTeam;

  if (!summary?.workspaceAccessible && summary) {
    return null;
  }

  if (!hasAnyDomainMetrics) {
    return (
      <Card style={{ padding: '1.25rem' }}>
        <h2 style={{ fontSize: '1.02rem', fontWeight: 600, marginBottom: '0.3rem' }}>
          Your Workspace Role Overview
        </h2>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Your current organization role does not include read permissions for CRM, Sales,
          Purchase, HR, or Team metrics. Check your workspace notifications or activity feed below,
          or contact an Organization Owner or Admin to request module access.
        </p>
      </Card>
    );
  }

  const salesInvoices = salesSection?.metrics?.invoices;
  const salesReceivablesDisplay = salesInvoices
    ? resolveCurrencyAggregateDisplay({
        hasMixedCurrencies: salesInvoices.hasMixedCurrencies,
        scalarAmount: salesInvoices.outstandingReceivables,
        buckets: salesInvoices.outstandingReceivablesByCurrency,
        emptyLabel: 'No outstanding balances',
      })
    : null;

  const purchaseBills = purchaseSection?.metrics?.bills;
  const purchasePayablesDisplay = purchaseBills
    ? resolveCurrencyAggregateDisplay({
        hasMixedCurrencies: purchaseBills.hasMixedCurrencies,
        scalarAmount: purchaseBills.unpaidBillsAmount,
        buckets: purchaseBills.unpaidBillsByCurrency,
        emptyLabel: 'No unpaid bills',
      })
    : null;

  const hrExpenses = hrSection?.metrics?.expenses;
  const hrExpensesDisplay = hrExpenses
    ? resolveCurrencyAggregateDisplay({
        hasMixedCurrencies: hrExpenses.hasMixedCurrencies,
        scalarAmount: hrExpenses.submittedExpensesAmount,
        buckets: hrExpenses.submittedExpensesByCurrency,
        emptyLabel: 'No submitted claims',
      })
    : null;

  const crmPipelineDisplay = crmData
    ? resolveCurrencyAggregateDisplay({
        hasMixedCurrencies: Boolean(crmData.hasMixedCurrencies),
        scalarAmount: crmData.totalPipelineValue,
        buckets: (crmData.pipelineValueByCurrency || []).map((b) => ({
          currency: b.currency,
          totalPipelineValue: b.totalPipelineValue,
        })),
        emptyLabel: '0.00',
      })
    : null;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
        gap: '1.15rem',
      }}
    >
      {/* CRM Summary Card */}
      {showCrmCard && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <Briefcase size={18} color="#0F766E" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>CRM Pipeline</h3>
            </div>
            {crmTargetPath && (
              <Button variant="ghost" size="sm" onClick={() => navigate(crmTargetPath)}>
                Open <ArrowUpRight size={14} />
              </Button>
            )}
          </div>

          {isCrmLoading ? (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Loading CRM metrics...
            </div>
          ) : isCrmError ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <FeedbackAlert
                variant="error"
                message={extractApiError(crmError, 'Failed to load CRM metrics.').message}
              />
              <div>
                <Button size="sm" variant="secondary" onClick={onRetryCrm}>
                  Retry CRM
                </Button>
              </div>
            </div>
          ) : crmData ? (
            <div>
              <MetricStatLine label="Total Leads" value={crmData.totalLeads} />
              <MetricStatLine label="Open Opportunities" value={crmData.openOpportunities} />
              <MetricStatLine label="Pending Follow-ups" value={crmData.pendingFollowupsCount} />
              <div style={{ paddingTop: '0.55rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Total Pipeline Value
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F766E' }}>
                  {crmPipelineDisplay?.primaryValue}
                </div>
                {crmPipelineDisplay?.isMixed && (
                  <CurrencyBucketList
                    items={(crmData.pipelineValueByCurrency || []).map((b) => ({
                      currency: b.currency,
                      amount: b.totalPipelineValue,
                    }))}
                  />
                )}
              </div>
            </div>
          ) : null}
        </Card>
      )}

      {/* Sales Summary Card */}
      {showSales && salesSection?.metrics && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <TrendingUp size={18} color="#0F766E" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Sales Overview</h3>
            </div>
            {salesTargetPath && (
              <Button variant="ghost" size="sm" onClick={() => navigate(salesTargetPath)}>
                Open <ArrowUpRight size={14} />
              </Button>
            )}
          </div>

          <div>
            {salesSection.metrics.customers && (
              <MetricStatLine
                label="Total Customers"
                value={salesSection.metrics.customers.totalCustomers}
              />
            )}
            {salesSection.metrics.orders && (
              <MetricStatLine
                label="Open Orders"
                value={salesSection.metrics.orders.openOrders}
                sub={`${salesSection.metrics.orders.totalOrders} total orders`}
              />
            )}
            {salesInvoices && salesReceivablesDisplay && (
              <>
                <MetricStatLine
                  label="Unpaid Invoices"
                  value={salesInvoices.unpaidInvoicesCount}
                  sub={`${salesInvoices.totalInvoices} total invoices`}
                />
                <div style={{ paddingTop: '0.55rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Outstanding Receivables
                  </div>
                  <div
                    style={{
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      color: salesReceivablesDisplay.isMixed ? '#C2410C' : '#0F766E',
                    }}
                  >
                    {salesReceivablesDisplay.primaryValue}
                  </div>
                  {(salesReceivablesDisplay.isMixed ||
                    salesInvoices.outstandingReceivablesByCurrency.some(
                      (b) => b.currency === 'UNKNOWN'
                    )) && (
                    <CurrencyBucketList
                      items={salesInvoices.outstandingReceivablesByCurrency.map((b) => ({
                        currency: b.currency,
                        amount: b.amountDue,
                        countLabel: `${b.invoiceCount} inv`,
                      }))}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </Card>
      )}

      {/* Purchase Summary Card */}
      {showPurchase && purchaseSection?.metrics && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <ShoppingBag size={18} color="#C2410C" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Purchase & Supply</h3>
            </div>
            {purchaseTargetPath && (
              <Button variant="ghost" size="sm" onClick={() => navigate(purchaseTargetPath)}>
                Open <ArrowUpRight size={14} />
              </Button>
            )}
          </div>

          <div>
            {purchaseSection.metrics.suppliers && (
              <MetricStatLine
                label="Suppliers"
                value={purchaseSection.metrics.suppliers.totalSuppliers}
              />
            )}
            {purchaseSection.metrics.requests && (
              <MetricStatLine
                label="Pending Requisitions"
                value={purchaseSection.metrics.requests.pendingRequests}
                sub={`${purchaseSection.metrics.requests.totalRequests} total requests`}
              />
            )}
            {purchaseSection.metrics.orders && (
              <MetricStatLine
                label="Open Purchase Orders"
                value={purchaseSection.metrics.orders.openOrders}
                sub={`${purchaseSection.metrics.orders.totalOrders} total orders`}
              />
            )}
            {purchaseBills && purchasePayablesDisplay && (
              <>
                <MetricStatLine
                  label="Unpaid Supplier Bills"
                  value={purchaseBills.unpaidBillsCount}
                  sub={`${purchaseBills.totalBills} total bills`}
                />
                <div style={{ paddingTop: '0.55rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Payables Due
                  </div>
                  <div
                    style={{
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      color: purchasePayablesDisplay.isMixed ? '#C2410C' : '#0F766E',
                    }}
                  >
                    {purchasePayablesDisplay.primaryValue}
                  </div>
                  {(purchasePayablesDisplay.isMixed ||
                    purchaseBills.unpaidBillsByCurrency.some((b) => b.currency === 'UNKNOWN')) && (
                    <CurrencyBucketList
                      items={purchaseBills.unpaidBillsByCurrency.map((b) => ({
                        currency: b.currency,
                        amount: b.amountDue,
                        countLabel: `${b.billCount} bill${b.billCount === 1 ? '' : 's'}`,
                      }))}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </Card>
      )}

      {/* HR Summary Card */}
      {showHr && hrSection?.metrics && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <UserCheck size={18} color="#0F766E" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Human Resources</h3>
            </div>
            {hrTargetPath && (
              <Button variant="ghost" size="sm" onClick={() => navigate(hrTargetPath)}>
                Open <ArrowUpRight size={14} />
              </Button>
            )}
          </div>

          <div>
            {hrSection.metrics.employees && (
              <MetricStatLine
                label="Active Employees"
                value={hrSection.metrics.employees.activeEmployees}
                sub={`${hrSection.metrics.employees.totalEmployees} total headcount`}
              />
            )}
            {hrSection.metrics.leave && (
              <MetricStatLine
                label="Pending Leave Requests"
                value={hrSection.metrics.leave.pendingLeaveRequests}
              />
            )}
            {hrExpenses && hrExpensesDisplay && (
              <>
                <MetricStatLine
                  label="Submitted Expense Claims"
                  value={hrExpenses.submittedExpensesCount}
                />
                <div style={{ paddingTop: '0.55rem' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Pending Expense Amount
                  </div>
                  <div
                    style={{
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      color: hrExpensesDisplay.isMixed ? '#C2410C' : '#0F766E',
                    }}
                  >
                    {hrExpensesDisplay.primaryValue}
                  </div>
                  {(hrExpensesDisplay.isMixed ||
                    hrExpenses.submittedExpensesByCurrency.some(
                      (b) => b.currency === 'UNKNOWN'
                    )) && (
                    <CurrencyBucketList
                      items={hrExpenses.submittedExpensesByCurrency.map((b) => ({
                        currency: b.currency,
                        amount: b.amount,
                        countLabel: `${b.count} claim${b.count === 1 ? '' : 's'}`,
                      }))}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </Card>
      )}

      {/* Team Summary Card */}
      {showTeam && teamSection?.metrics && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <Users size={18} color="#0F766E" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Workspace Team</h3>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.PLATFORM_MEMBERS)}>
              Members <ArrowUpRight size={14} />
            </Button>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.65rem', paddingTop: '0.25rem' }}>
            <span style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {teamSection.metrics.activeMembers}
            </span>
            <Badge variant="success">Active members</Badge>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Organization members with active workspace access.
          </p>
        </Card>
      )}
    </div>
  );
};
