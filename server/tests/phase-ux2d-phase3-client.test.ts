import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { invalidateDashboardSummaries } from '../../client/src/features/dashboard/utils/dashboardInvalidation';
import { classifyDashboardApiError } from '../../client/src/utils/apiError';

const clientRoot = path.resolve(__dirname, '../../client/src');

describe('UX-2D Phase 3 — Cross-Dashboard Polish, Cache Sync, Responsive & Guards', () => {
  it('1. Invalidates both module summary and tenant dashboard summary scoped strictly to active organizationId', () => {
    const invalidated: unknown[] = [];
    const fakeQueryClient = {
      invalidateQueries: async (filters?: { queryKey?: unknown }) => {
        invalidated.push(filters?.queryKey);
      },
    };

    invalidateDashboardSummaries(fakeQueryClient, 'crm', 'org-1');
    invalidateDashboardSummaries(fakeQueryClient, 'sales', 'org-1');
    invalidateDashboardSummaries(fakeQueryClient, 'purchase', 'org-1');
    invalidateDashboardSummaries(fakeQueryClient, 'hr', 'org-1');
    // Missing orgId must be ignored so unrelated org caches stay untouched
    invalidateDashboardSummaries(fakeQueryClient, 'sales', null);
    invalidateDashboardSummaries(fakeQueryClient, 'hr', '');

    assert.deepEqual(invalidated, [
      ['dashboard', 'summary', 'org-1'],
      ['crm', 'dashboard', 'org-1'],
      ['dashboard', 'summary', 'org-1'],
      ['sales', 'dashboard', 'summary', 'org-1'],
      ['dashboard', 'summary', 'org-1'],
      ['purchase', 'dashboard', 'summary', 'org-1'],
      ['dashboard', 'summary', 'org-1'],
      ['hr', 'dashboard', 'summary', 'org-1'],
    ]);
  });

  it('2. Wires dashboard summary cache invalidation into all CRM, Sales, Purchase, and HR mutation hooks', () => {
    const hookFiles = [
      'features/crm/hooks/useCrm.ts',
      'features/sales/hooks/useCustomers.ts',
      'features/sales/hooks/useQuotations.ts',
      'features/sales/hooks/useOrders.ts',
      'features/sales/hooks/useInvoices.ts',
      'features/sales/hooks/usePayments.ts',
      'features/purchase/hooks/useSuppliers.ts',
      'features/purchase/hooks/usePurchaseRequests.ts',
      'features/purchase/hooks/usePurchaseOrders.ts',
      'features/purchase/hooks/useReceipts.ts',
      'features/purchase/hooks/useSupplierBills.ts',
      'features/hr/hooks/useEmployees.ts',
      'features/hr/hooks/useDepartments.ts',
      'features/hr/hooks/useAttendance.ts',
      'features/hr/hooks/useLeave.ts',
      'features/hr/hooks/useExpenses.ts',
    ];

    for (const rel of hookFiles) {
      const src = fs.readFileSync(path.join(clientRoot, rel), 'utf8');
      assert.match(src, /invalidateDashboardSummaries\(/, `${rel} must call invalidateDashboardSummaries`);

      const mutationCount = (src.match(/useMutation\(/g) || []).length;
      const callCount = (src.match(/invalidateDashboardSummaries\(queryClient,/g) || []).length;
      if (rel === 'features/crm/hooks/useCrm.ts') {
        // useContacts (3) and update/deleteActivity (2) do not affect dashboard summary metrics;
        // Leads (4), CreateLead (1), Opportunities (3), CreateOpportunity (1), createActivity (1), Followups (4) = 14
        assert.equal(callCount, 14, `${rel} must wire invalidateDashboardSummaries on all 14 dashboard-affecting mutations`);
        assert.equal(
          src.includes("queryKey: ['crm', 'dashboard'"),
          false,
          `${rel} must route dashboard invalidation through invalidateDashboardSummaries helper`
        );
      } else {
        assert.equal(
          callCount,
          mutationCount,
          `${rel} has ${mutationCount} mutations but ${callCount} invalidateDashboardSummaries calls`
        );
      }
    }
  });

  it('3. Upgrades StatsCard with loading/error/optional subtitle & changeSuffix and removes fabricated vs last month copy', () => {
    const statsCardSrc = fs.readFileSync(
      path.join(clientRoot, 'components/widgets/StatsCard.tsx'),
      'utf8'
    );
    const hrPageSrc = fs.readFileSync(
      path.join(clientRoot, 'features/hr/pages/HrDashboardPage.tsx'),
      'utf8'
    );
    const purchasePageSrc = fs.readFileSync(
      path.join(clientRoot, 'features/purchase/pages/PurchaseDashboardPage.tsx'),
      'utf8'
    );
    const crmPageSrc = fs.readFileSync(
      path.join(clientRoot, 'features/crm/pages/CrmDashboardPage.tsx'),
      'utf8'
    );

    assert.match(statsCardSrc, /subtitle\?: string;/);
    assert.match(statsCardSrc, /changeSuffix\?: string;/);
    assert.match(statsCardSrc, /isLoading\?: boolean;/);
    assert.match(statsCardSrc, /isError\?: boolean;/);
    assert.match(statsCardSrc, /aria-busy="true"/);
    assert.equal(statsCardSrc.includes('vs last month'), false);
    assert.equal(hrPageSrc.includes('vs last month'), false);
    assert.equal(purchasePageSrc.includes('vs last month'), false);
    assert.equal(crmPageSrc.includes('vs last month'), false);
  });

  it('4. Ensures responsive min(100%, ...) grid widths and minWidth: 0 containment across dashboards', () => {
    const filesToCheck = [
      'features/purchase/pages/PurchaseDashboardPage.tsx',
      'features/hr/pages/HrDashboardPage.tsx',
      'features/platform/pages/PlatformAdminConsolePage.tsx',
    ];

    for (const rel of filesToCheck) {
      const src = fs.readFileSync(path.join(clientRoot, rel), 'utf8');
      assert.equal(/minmax\(\s*\d+px/.test(src), false, `${rel} must use minmax(min(100%, ...), 1fr)`);
      assert.match(src, /minWidth:\s*0/);
    }

    const salesPageSrc = fs.readFileSync(
      path.join(clientRoot, 'features/sales/pages/SalesDashboardPage.tsx'),
      'utf8'
    );
    const crmPageSrc = fs.readFileSync(
      path.join(clientRoot, 'features/crm/pages/CrmDashboardPage.tsx'),
      'utf8'
    );
    assert.match(salesPageSrc, /minWidth:\s*0/);
    assert.match(crmPageSrc, /minWidth:\s*0/);
  });

  it('5. Standardizes Purchase & HR route guards to fail-closed RoutePermissionGuard and verifies org-switch cache invalidation', () => {
    const purchaseRoutesSrc = fs.readFileSync(
      path.join(clientRoot, 'features/purchase/routes.tsx'),
      'utf8'
    );
    const hrRoutesSrc = fs.readFileSync(
      path.join(clientRoot, 'features/hr/routes.tsx'),
      'utf8'
    );
    const appRouterSrc = fs.readFileSync(
      path.join(clientRoot, 'app/router/AppRouter.tsx'),
      'utf8'
    );
    const useOrgsSrc = fs.readFileSync(
      path.join(clientRoot, 'features/platform/hooks/useOrganizations.ts'),
      'utf8'
    );

    assert.match(purchaseRoutesSrc, /RoutePermissionGuard/);
    assert.equal(purchaseRoutesSrc.includes('const AccessDenied'), false);
    assert.match(hrRoutesSrc, /RoutePermissionGuard/);
    assert.equal(hrRoutesSrc.includes('const AccessDenied'), false);

    // Module entitlements guard wraps all four ERP modules cleanly
    assert.match(appRouterSrc, /withModuleGuard\(crmRoutes, 'ERP', 'crm'\)/);
    assert.match(appRouterSrc, /withModuleGuard\(salesRoutes, 'ERP', 'sales'\)/);
    assert.match(appRouterSrc, /withModuleGuard\(hrRoutes, 'ERP', 'hr'\)/);
    assert.match(appRouterSrc, /withModuleGuard\(purchaseRoutes, 'ERP', 'purchase'\)/);

    // Switching organization clears permissions, entitlements, and every dashboard summary cache
    assert.match(useOrgsSrc, /queryKey:\s*\['me', 'permissions'\]/);
    assert.match(useOrgsSrc, /queryKey:\s*\['me', 'entitlements'\]/);
    assert.match(useOrgsSrc, /queryKey:\s*\['dashboard'\]/);
    assert.match(useOrgsSrc, /queryKey:\s*\['sales'\]/);
    assert.match(useOrgsSrc, /queryKey:\s*\['purchase'\]/);
    assert.match(useOrgsSrc, /queryKey:\s*\['hr'\]/);
    assert.match(useOrgsSrc, /queryKey:\s*\['crm'\]/);
  });

  it('6. Classifies 401, 403, 5xx, and network errors safely without leaking raw server diagnostics', () => {
    const err401 = { response: { status: 401, data: { message: 'jwt expired sql detail' } } };
    const err403 = { response: { status: 403, data: { code: 'FORBIDDEN', message: 'Internal role X mismatch' } } };
    const err500 = { response: { status: 500, data: { message: 'ERROR: relation purchase_orders does not exist at char 42' } } };
    const errNet = { code: 'ERR_NETWORK', message: 'connect ECONNREFUSED 127.0.0.1:5000', request: {} };

    const c401 = classifyDashboardApiError(err401);
    assert.equal(c401.kind, 'unauthenticated');
    assert.equal(c401.canRetry, false);
    assert.equal(c401.shortLabel, 'Sign in required');
    assert.equal(c401.userMessage.includes('sql'), false);

    const c403 = classifyDashboardApiError(err403);
    assert.equal(c403.kind, 'forbidden');
    assert.equal(c403.canRetry, false);
    assert.equal(c403.shortLabel, 'Restricted');
    assert.equal(c403.userMessage.includes('Internal role'), false);

    const c500 = classifyDashboardApiError(err500);
    assert.equal(c500.kind, 'server');
    assert.equal(c500.canRetry, true);
    assert.equal(c500.shortLabel, 'Unavailable');
    assert.equal(c500.userMessage.includes('purchase_orders'), false);

    const cNet = classifyDashboardApiError(errNet);
    assert.equal(cNet.kind, 'network');
    assert.equal(cNet.canRetry, true);
    assert.equal(cNet.shortLabel, 'Network error');
    assert.equal(cNet.userMessage.includes('ECONNREFUSED'), false);
  });
});
