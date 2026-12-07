import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import { salesDashboardKeys } from '../../client/src/features/sales/utils/salesDashboardHelpers';
import {
  formatDashboardCurrency,
  resolveCurrencyAggregateDisplay,
} from '../../client/src/features/dashboard/utils/tenantDashboardHelpers';

const salesApiPath = path.resolve(
  __dirname,
  '../../client/src/features/sales/api/salesDashboardApi.ts'
);
const purchaseApiPath = path.resolve(
  __dirname,
  '../../client/src/features/purchase/api/purchaseDashboardApi.ts'
);
const hrApiPath = path.resolve(
  __dirname,
  '../../client/src/features/hr/api/hrDashboardApi.ts'
);
const purchaseHookPath = path.resolve(
  __dirname,
  '../../client/src/features/purchase/hooks/usePurchaseDashboard.ts'
);
const hrHookPath = path.resolve(
  __dirname,
  '../../client/src/features/hr/hooks/useHrDashboard.ts'
);
const salesPagePath = path.resolve(
  __dirname,
  '../../client/src/features/sales/pages/SalesDashboardPage.tsx'
);
const purchasePagePath = path.resolve(
  __dirname,
  '../../client/src/features/purchase/pages/PurchaseDashboardPage.tsx'
);
const hrPagePath = path.resolve(
  __dirname,
  '../../client/src/features/hr/pages/HrDashboardPage.tsx'
);

function loadApiWithMockedClient<T>(modulePath: string) {
  const calls: string[] = [];
  const fakeClient = {
    get: async (url: string) => {
      calls.push(url);
      return { data: { data: { organizationId: 'org-1' } } };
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
    delete require.cache[modulePath];
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const loaded = require(modulePath) as T;
    return { loaded, calls };
  } finally {
    (Module as unknown as {
      _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
    })._load = originalLoad;
  }
}

function loadHookModuleWithMockedClient(modulePath: string) {
  const originalLoad = (Module as unknown as {
    _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
  })._load;

  (Module as unknown as {
    _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
  })._load = function patchedLoad(request: string, parent: NodeModule | null, isMain: boolean) {
    if (request === '@/app/api/apiClient') {
      return {
        apiClient: { get: async () => ({ data: { data: {} } }) },
        useOrganizationId: () => 'org-1',
      };
    }
    if (request === '@tanstack/react-query') {
      return { useQuery: () => ({}) };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    delete require.cache[modulePath];
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require(modulePath) as Record<string, any>;
  } finally {
    (Module as unknown as {
      _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
    })._load = originalLoad;
  }
}

describe('UX-2D Phase 2 — Module Summary Client Contracts, Cache Isolation & Currency Safety', () => {
  it('1. Calls exact Sales, Purchase, and HR summary API endpoints cleanly', async () => {
    const sales = loadApiWithMockedClient<{ salesDashboardApi: { getSummary: () => Promise<unknown> } }>(
      salesApiPath
    );
    await sales.loaded.salesDashboardApi.getSummary();
    assert.deepEqual(sales.calls, ['/sales/dashboard/summary']);

    const purchase = loadApiWithMockedClient<{
      purchaseDashboardApi: { getSummary: () => Promise<unknown> };
    }>(purchaseApiPath);
    await purchase.loaded.purchaseDashboardApi.getSummary();
    assert.deepEqual(purchase.calls, ['/purchase/dashboard/summary']);

    const hr = loadApiWithMockedClient<{ hrDashboardApi: { getSummary: () => Promise<unknown> } }>(
      hrApiPath
    );
    await hr.loaded.hrDashboardApi.getSummary();
    assert.deepEqual(hr.calls, ['/hr/dashboard/summary']);
  });

  it('2. Scopes React Query keys cleanly by organizationId to guarantee org-switch cache isolation', () => {
    const { purchaseDashboardKeys } = loadHookModuleWithMockedClient(purchaseHookPath);
    const { hrDashboardKeys } = loadHookModuleWithMockedClient(hrHookPath);

    assert.deepEqual(salesDashboardKeys.summary('org-a'), ['sales', 'dashboard', 'summary', 'org-a']);
    assert.notDeepEqual(salesDashboardKeys.summary('org-a'), salesDashboardKeys.summary('org-b'));

    assert.deepEqual(purchaseDashboardKeys.summary('org-a'), [
      'purchase',
      'dashboard',
      'summary',
      'org-a',
    ]);
    assert.notDeepEqual(
      purchaseDashboardKeys.summary('org-a'),
      purchaseDashboardKeys.summary('org-b')
    );

    assert.deepEqual(hrDashboardKeys.summary('org-a'), ['hr', 'dashboard', 'summary', 'org-a']);
    assert.notDeepEqual(hrDashboardKeys.summary('org-a'), hrDashboardKeys.summary('org-b'));
  });

  it('3. Formats multi-currency and UNKNOWN buckets separately without USD defaults', () => {
    assert.equal(formatDashboardCurrency(1500, 'USD'), '$1,500.00');
    assert.equal(formatDashboardCurrency(1500, 'INR'), '₹1,500.00');
    assert.equal(formatDashboardCurrency(1500, 'UNKNOWN'), '1,500.00 (UNKNOWN)');
    assert.equal(formatDashboardCurrency(0, undefined), '0.00');

    const mixed = resolveCurrencyAggregateDisplay({
      hasMixedCurrencies: true,
      scalarAmount: null,
      buckets: [
        { currency: 'INR', totalAmount: 5000, invoiceCount: 2 },
        { currency: 'USD', totalAmount: 1000, invoiceCount: 1 },
      ],
    });
    assert.equal(mixed.primaryValue, 'Mixed currencies');
    assert.equal(mixed.buckets.length, 2);
  });

  it('4. Verifies Sales, Purchase, and HR pages fetch recent lists strictly under limit: 5 with permissions and keep unavailable states distinct from zero', () => {
    const salesSrc = fs.readFileSync(salesPagePath, 'utf8');
    const purchaseSrc = fs.readFileSync(purchasePagePath, 'utf8');
    const hrSrc = fs.readFileSync(hrPagePath, 'utf8');

    // Keep inaccessible sections visually distinct from zero
    assert.match(salesSrc, /Restricted/);
    assert.match(salesSrc, /Module disabled/);
    assert.match(purchaseSrc, /Restricted/);
    assert.match(purchaseSrc, /Module disabled/);
    assert.match(hrSrc, /Restricted/);
    assert.match(hrSrc, /Module disabled/);

    // Purchase & HR fetch summary & recent lists strictly with limit: 5 gated by permissions
    assert.match(purchaseSrc, /usePurchaseDashboard\(\{\s*enabled:\s*(?:!permissionsLoading\s*&&\s*)?canViewAnyPurchase/);
    assert.match(purchaseSrc, /usePurchaseOrders\(\{ page: 1, limit: 5 \}, \{ enabled:\s*(?:!permissionsLoading\s*&&\s*)?canViewOrders \}\)/);
    assert.match(purchaseSrc, /useSupplierBills\(\{ page: 1, limit: 5 \}, \{ enabled:\s*(?:!permissionsLoading\s*&&\s*)?canViewBills \}\)/);
    assert.equal(purchaseSrc.includes('useSuppliers('), false);
    assert.equal(purchaseSrc.includes('usePurchaseRequests('), false);
    assert.equal(purchaseSrc.includes('useReceipts('), false);

    assert.match(hrSrc, /useHrDashboard\(\{\s*enabled:\s*(?:!permissionsLoading\s*&&\s*)?canViewAnyHr/);
    assert.match(hrSrc, /useLeave\(\{ page: 1, limit: 5, status: 'PENDING' \}, \{ enabled:\s*(?:!permissionsLoading\s*&&\s*)?canViewLeave \}\)/);
    assert.match(hrSrc, /useExpenses\(\{ page: 1, limit: 5, status: 'SUBMITTED' \}, \{ enabled:\s*(?:!permissionsLoading\s*&&\s*)?canViewExpenses \}\)/);
    assert.equal(hrSrc.includes('useEmployees('), false);
    assert.equal(hrSrc.includes('useDepartments('), false);
    assert.equal(hrSrc.includes('useAttendance('), false);

    // Zero salary/payroll data access and zero USD fallback strings in module summary pages
    assert.equal(/\.salary\b|\bsalary\s*:|\bpayroll\b/i.test(hrSrc), false);
    assert.equal(salesSrc.includes("currency = 'USD'"), false);
  });
});
