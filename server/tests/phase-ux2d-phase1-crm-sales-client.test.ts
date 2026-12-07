import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import {
  CRM_REPORTING_PERIOD_OPTIONS,
  DEFAULT_CRM_REPORTING_PERIOD,
  crmDashboardKeys,
  formatCrmCurrency,
  formatCrmOpportunityCloseDate,
  getCrmPeriodLabel,
  resolveCrmDashboardDataGates,
} from '../../client/src/features/crm/utils/crmDashboardHelpers';
import {
  SALES_DASHBOARD_PERMISSIONS,
  extractSalesErrorMessage,
  isSalesForbiddenError,
  resolveSalesDashboardPermissions,
  resolveSalesResourceState,
} from '../../client/src/features/sales/utils/salesDashboardHelpers';

const crmPagePath = path.resolve(__dirname, '../../client/src/features/crm/pages/CrmDashboardPage.tsx');
const crmHooksPath = path.resolve(__dirname, '../../client/src/features/crm/hooks/useCrm.ts');
const crmApiPath = path.resolve(__dirname, '../../client/src/features/crm/api/crmApi.ts');

const salesPagePath = path.resolve(
  __dirname,
  '../../client/src/features/sales/pages/SalesDashboardPage.tsx'
);
const salesHookPath = path.resolve(__dirname, '../../client/src/features/sales/hooks/useSales.ts');
const salesResourceHookPaths = [
  'useCustomers.ts',
  'useQuotations.ts',
  'useOrders.ts',
  'useInvoices.ts',
  'usePayments.ts',
].map((name) => path.resolve(__dirname, '../../client/src/features/sales/hooks', name));

function loadCrmApiWithMockedClient() {
  const calls: Array<{ url: string; config?: { params?: Record<string, unknown> } }> = [];
  const fakeClient = {
    get: async (url: string, config?: { params?: Record<string, unknown> }) => {
      calls.push({ url, config });
      return { data: { data: {} } };
    },
  };

  const originalLoad = (Module as unknown as {
    _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
  })._load;

  (Module as unknown as {
    _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
  })._load = function patchedLoad(request: string, parent: NodeModule | null, isMain: boolean) {
    if (request === '@/app/api/apiClient') {
      return { apiClient: fakeClient };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    delete require.cache[crmApiPath];
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { crmApi } = require(crmApiPath) as typeof import('../../client/src/features/crm/api/crmApi');
    return { crmApi, calls };
  } finally {
    (Module as unknown as {
      _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
    })._load = originalLoad;
  }
}

describe('UX-2D Phase 1 — CRM & Sales Immediate Accuracy and RBAC Fixes', () => {
  describe('CRM Dashboard', () => {
    it('1. Maps every reporting period option cleanly and builds distinct period-scoped React Query keys', () => {
      assert.equal(DEFAULT_CRM_REPORTING_PERIOD, 'month');
      assert.deepEqual(
        CRM_REPORTING_PERIOD_OPTIONS.map((o) => [o.label, o.value]),
        [
          ['This month', 'month'],
          ['Last 30 days', '30d'],
          ['This quarter', 'quarter'],
          ['All time', 'all'],
        ]
      );
      assert.equal(getCrmPeriodLabel('month'), 'This month');
      assert.equal(getCrmPeriodLabel('30d'), 'Last 30 days');
      assert.equal(getCrmPeriodLabel('quarter'), 'This quarter');
      assert.equal(getCrmPeriodLabel('all'), 'All time');

      const keys = CRM_REPORTING_PERIOD_OPTIONS.map((o) => crmDashboardKeys.metrics('org-1', o.value));
      const serialized = new Set(keys.map((k) => JSON.stringify(k)));
      assert.equal(serialized.size, 4);
      assert.deepEqual(crmDashboardKeys.metrics('org-1', 'quarter'), ['crm', 'dashboard', 'org-1', 'quarter']);
    });

    it('2. Sends exact ?period= param when provided and omits query params when omitted', async () => {
      const { crmApi, calls } = loadCrmApiWithMockedClient();

      await crmApi.getDashboardMetrics();
      await crmApi.getDashboardMetrics('month');
      await crmApi.getDashboardMetrics('30d');
      await crmApi.getDashboardMetrics('quarter');
      await crmApi.getDashboardMetrics('all');

      assert.equal(calls.length, 5);
      assert.deepEqual(calls[0], { url: '/crm/dashboard', config: { params: undefined } });
      assert.deepEqual(calls[1], { url: '/crm/dashboard', config: { params: { period: 'month' } } });
      assert.deepEqual(calls[2], { url: '/crm/dashboard', config: { params: { period: '30d' } } });
      assert.deepEqual(calls[3], { url: '/crm/dashboard', config: { params: { period: 'quarter' } } });
      assert.deepEqual(calls[4], { url: '/crm/dashboard', config: { params: { period: 'all' } } });
    });

    it('3. Disables followups/opportunities list queries for crm.dashboard.view-only users and decouples lead creation', () => {
      assert.deepEqual(
        resolveCrmDashboardDataGates({ canViewOpportunities: false, canViewFollowups: false }),
        { enableOpportunitiesList: false, enableFollowupsList: false, enableLeadsList: false }
      );
      assert.deepEqual(
        resolveCrmDashboardDataGates({ canViewOpportunities: true, canViewFollowups: false }),
        { enableOpportunitiesList: true, enableFollowupsList: false, enableLeadsList: false }
      );
      assert.deepEqual(
        resolveCrmDashboardDataGates({ canViewOpportunities: false, canViewFollowups: true }),
        { enableOpportunitiesList: false, enableFollowupsList: true, enableLeadsList: false }
      );

      const hooksSrc = fs.readFileSync(crmHooksPath, 'utf8');
      assert.match(hooksSrc, /export const useCreateLead = \(\) =>/);
      assert.match(hooksSrc, /export const useCreateOpportunity = \(\) =>/);
      assert.match(hooksSrc, /queryKey:\s*crmDashboardKeys\.metrics\(orgId,\s*period\)/);
      assert.match(hooksSrc, /enabled:\s*Boolean\(orgId\)\s*&&\s*\(options\?\.enabled\s*\?\?\s*true\)/);

      const pageSrc = fs.readFileSync(crmPagePath, 'utf8');
      assert.match(pageSrc, /useCreateLead\(\)/);
      assert.match(pageSrc, /useCreateOpportunity\(\)/);
      assert.equal(pageSrc.includes('useLeads('), false);
      assert.match(pageSrc, /hasPermission\('crm\.opportunities\.view'\)/);
      assert.match(pageSrc, /hasPermission\('crm\.followups\.view'\)/);
      assert.match(pageSrc, /hasPermission\('crm\.followups\.update'\)/);
      assert.match(pageSrc, /\{ enabled: dataGates\.enableFollowupsList \}/);
      assert.match(pageSrc, /\{ enabled: dataGates\.enableOpportunitiesList \}/);
    });

    it('4. Formats Recent Opportunities with actual currency, renames column to CLOSE DATE, and removes misleading month-over-month copy', () => {
      assert.equal(formatCrmCurrency(25000, 'INR'), '₹25,000');
      assert.equal(formatCrmCurrency(25000, 'USD'), '$25,000');
      assert.equal(formatCrmCurrency(25000, 'UNKNOWN'), '25,000 UNKNOWN');
      assert.equal(formatCrmCurrency(25000, undefined), '25,000');
      assert.equal(formatCrmCurrency(null, 'USD'), '—');
      assert.equal(formatCrmOpportunityCloseDate(null), '—');
      assert.notEqual(formatCrmOpportunityCloseDate('2026-12-31T00:00:00.000Z'), 'Unassigned');

      const pageSrc = fs.readFileSync(crmPagePath, 'utf8');
      assert.match(pageSrc, /formatCurrency\(opp\.expectedValue,\s*opp\.currency\)/);
      assert.match(pageSrc, /CLOSE DATE/);
      assert.equal(pageSrc.includes('>OWNER<'), false);
      assert.equal(pageSrc.includes("'Unassigned'"), false);
      assert.equal(pageSrc.includes('vs last month'), false);
      assert.match(pageSrc, /const effectivePeriod: CrmDashboardPeriod = metrics\?\.period \?\? reportingPeriod;/);
      assert.match(pageSrc, /Reporting period: \{effectivePeriodLabel\}/);
    });
  });

  describe('Sales Dashboard', () => {
    it('5. Maps backend permission keys and disables non-permitted queries for partial-role users (e.g. sales.invoice.view only)', () => {
      assert.deepEqual(SALES_DASHBOARD_PERMISSIONS, {
        customers: 'sales.customer.view',
        quotations: 'sales.order.view',
        orders: 'sales.order.view',
        invoices: 'sales.invoice.view',
        payments: 'sales.payment.view',
      });

      const invoiceOnly = resolveSalesDashboardPermissions((key) => key === 'sales.invoice.view');
      assert.deepEqual(invoiceOnly, {
        customers: false,
        quotations: false,
        orders: false,
        invoices: true,
        payments: false,
      });

      const orderOnly = resolveSalesDashboardPermissions((key) => key === 'sales.order.view');
      assert.deepEqual(orderOnly, {
        customers: false,
        quotations: true,
        orders: true,
        invoices: false,
        payments: false,
      });

      for (const hookPath of salesResourceHookPaths) {
        const src = fs.readFileSync(hookPath, 'utf8');
        assert.match(src, /options\?:\s*\{\s*enabled\?:\s*boolean\s*\}/);
        assert.match(src, /enabled:\s*Boolean\(orgId\)\s*&&\s*\(options\?\.enabled\s*\?\?\s*true\)/);
      }

      const salesHookSrc = fs.readFileSync(salesHookPath, 'utf8');
      assert.match(salesHookSrc, /useSalesDashboardSummary\(\{ enabled: enableSummary \}\)/);
      assert.match(salesHookSrc, /useOrders\(\{ limit: 5 \}, \{ enabled: enableOrders \}\)/);
      assert.match(salesHookSrc, /useInvoices\(\{ limit: 5 \}, \{ enabled: enableInvoices \}\)/);
      assert.match(salesHookSrc, /usePayments\(\{ limit: 5 \}, \{ enabled: enablePayments \}\)/);
      assert.equal(salesHookSrc.includes('limit: 50'), false);
    });

    it('6. Distinguishes 403 permission denial from genuine failures and avoids whole-page error blocking', () => {
      const err403 = { response: { status: 403, data: { message: 'Forbidden' } } };
      const err500 = { response: { status: 500, data: { message: 'Database error' } } };

      assert.equal(isSalesForbiddenError(err403), true);
      assert.equal(isSalesForbiddenError(err500), false);
      assert.equal(
        extractSalesErrorMessage(err500),
        'A server error occurred while loading metrics. Please retry shortly.'
      );

      assert.equal(
        resolveSalesResourceState({ enabled: false, isLoading: false, isError: false }),
        'disabled'
      );
      assert.equal(
        resolveSalesResourceState({ enabled: true, isLoading: true, isError: false }),
        'loading'
      );
      assert.equal(
        resolveSalesResourceState({ enabled: true, isLoading: false, isError: true, error: err403 }),
        'forbidden'
      );
      assert.equal(
        resolveSalesResourceState({ enabled: true, isLoading: false, isError: true, error: err500 }),
        'error'
      );
      assert.equal(
        resolveSalesResourceState({ enabled: true, isLoading: false, isError: false }),
        'ready'
      );

      const pageSrc = fs.readFileSync(salesPagePath, 'utf8');
      // Must not abort entire page with global `if (isError)`
      assert.equal(pageSrc.includes('if (isError)'), false);
      // Must provide section-level retry controls for genuine errors
      assert.match(pageSrc, /renderSectionFeedback/);
      assert.match(pageSrc, /summaryQuery\.refetch\(\)/);
      assert.match(pageSrc, /orders\.refetch\(\)/);
      assert.match(pageSrc, /invoices\.refetch\(\)/);
      assert.match(pageSrc, /payments\.refetch\(\)/);
    });

    it('7. Uses SQL summary metrics instead of client-side financial reduction and enforces semantic keyboard-accessible navigation', () => {
      const pageSrc = fs.readFileSync(salesPagePath, 'utf8');

      // Client-side paginated financial summing must not exist
      assert.equal(pageSrc.includes('totalInvoicedAmount = invoices'), false);
      assert.equal(pageSrc.includes('outstandingAmount = invoices'), false);
      assert.equal(pageSrc.includes('totalPaymentsReceived = payments'), false);
      assert.match(pageSrc, /resolveCurrencyAggregateDisplay/);
      assert.match(pageSrc, /formatDashboardCurrency/);

      // Uses semantic <button type="button"> for KPI cards and recent rows instead of clickable <div>
      assert.match(pageSrc, /<button[\s\S]*?type="button"[\s\S]*?className="dashboard-interactive-card"/);
      assert.match(pageSrc, /<button[\s\S]*?type="button"[\s\S]*?className="dashboard-interactive-row"/);
      assert.equal(pageSrc.includes('sales.quotation.view'), false);
    });
  });
});
