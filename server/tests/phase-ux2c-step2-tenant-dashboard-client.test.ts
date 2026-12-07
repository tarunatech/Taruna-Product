import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import {
  formatDashboardCurrency,
  resolveCurrencyAggregateDisplay,
  resolveDashboardDataGates,
  resolveDashboardModuleCards,
  resolveGlobalSearchTarget,
  resolveWorkspaceRestrictionNotice,
  tenantDashboardKeys,
} from '../../client/src/features/dashboard/utils/tenantDashboardHelpers';
import {
  getInitialSidebarOpen,
  isMobileViewport,
  MOBILE_SIDEBAR_BREAKPOINT,
} from '../../client/src/components/layout/layoutHelpers';
import { filterNavItemsByPermission } from '../../client/src/components/layout/sidebarNav';
import { ROUTES } from '../../client/src/constants/routes';
import type { MemberWorkspaceEntitlementsDto } from '../../client/src/features/platform/types/platform.types';

function makeEntitlements(
  overrides: Partial<MemberWorkspaceEntitlementsDto> = {}
): MemberWorkspaceEntitlementsDto {
  return {
    organizationId: 'org-1',
    enforcementEnabled: true,
    workspaceAccessible: true,
    effectiveStatus: 'ACTIVE',
    modules: [
      { productKey: 'ERP', moduleKey: 'crm', isEnabled: true, isAccessible: true },
      { productKey: 'ERP', moduleKey: 'sales', isEnabled: true, isAccessible: true },
      { productKey: 'ERP', moduleKey: 'purchase', isEnabled: true, isAccessible: true },
      { productKey: 'ERP', moduleKey: 'hr', isEnabled: true, isAccessible: true },
      { productKey: 'ERP', moduleKey: 'inventory', isEnabled: true, isAccessible: true },
      { productKey: 'E-COMMERCE', moduleKey: 'ecommerce', isEnabled: true, isAccessible: true },
      { productKey: 'WEBSITE', moduleKey: 'website', isEnabled: true, isAccessible: true },
    ],
    ...overrides,
  };
}

function loadOrganizationApiWithMockClient(mockClient: {
  get: (url: string, config?: unknown) => Promise<unknown>;
}) {
  const apiModulePath = require.resolve(
    '../../client/src/features/platform/api/organizationApi'
  );
  delete require.cache[apiModulePath];

  const modAny = Module as unknown as {
    _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
  };
  const originalLoad = modAny._load;

  modAny._load = function patchedLoad(request: string, parent: NodeModule | null, isMain: boolean) {
    if (request.endsWith('app/api/apiClient')) {
      return { apiClient: mockClient };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require(apiModulePath) as {
      organizationApi: {
        getCurrent: () => Promise<{ id: string; name: string; currency: string; timezone: string }>;
      };
    };
    return loaded.organizationApi;
  } finally {
    modAny._load = originalLoad;
  }
}

function loadDashboardApiWithMockClient(mockClient: {
  get: (url: string, config?: unknown) => Promise<unknown>;
}) {
  const apiModulePath = require.resolve(
    '../../client/src/features/dashboard/api/dashboardApi'
  );
  delete require.cache[apiModulePath];

  const modAny = Module as unknown as {
    _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
  };
  const originalLoad = modAny._load;

  modAny._load = function patchedLoad(request: string, parent: NodeModule | null, isMain: boolean) {
    if (request.endsWith('app/api/apiClient')) {
      return { apiClient: mockClient };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require(apiModulePath) as {
      dashboardApi: {
        getSummary: () => Promise<{ organizationId: string }>;
      };
    };
    return loaded.dashboardApi;
  } finally {
    modAny._load = originalLoad;
  }
}

describe('UX-2C Step 2 — Tenant Dashboard Frontend & Shell Integration Tests', () => {
  it('1-2. Calls /dashboard/summary API cleanly and scopes React Query keys by organizationId', async () => {
    const requestedUrls: string[] = [];
    const mockSummary = { organizationId: 'org-alpha', workspaceAccessible: true };
    const dashboardApi = loadDashboardApiWithMockClient({
      get: async (url: string) => {
        requestedUrls.push(url);
        return { data: { data: mockSummary } };
      },
    });

    const res = await dashboardApi.getSummary();
    assert.deepEqual(requestedUrls, ['/dashboard/summary']);
    assert.equal(res.organizationId, 'org-alpha');

    assert.deepEqual(tenantDashboardKeys.summary('org-a'), ['dashboard', 'summary', 'org-a']);
    assert.deepEqual(tenantDashboardKeys.summary('org-b'), ['dashboard', 'summary', 'org-b']);
    assert.notDeepEqual(
      tenantDashboardKeys.summary('org-a'),
      tenantDashboardKeys.summary('org-b')
    );

    // organizationApi.getCurrent unwraps `{ context, organization }` cleanly
    const orgApi = loadOrganizationApiWithMockClient({
      get: async () => ({
        data: {
          data: {
            context: { organizationId: 'org-alpha' },
            organization: { id: 'org-alpha', name: 'Alpha Corp', currency: 'INR', timezone: 'Asia/Kolkata' },
          },
        },
      }),
    });
    const currentOrg = await orgApi.getCurrent();
    assert.equal(currentOrg.id, 'org-alpha');
    assert.equal(currentOrg.name, 'Alpha Corp');
    assert.equal(currentOrg.currency, 'INR');
  });

  it('3-5. Resolves module availability states and permission-based navigation targets accurately', () => {
    const entitlements = makeEntitlements({
      modules: [
        { productKey: 'ERP', moduleKey: 'crm', isEnabled: true, isAccessible: true },
        { productKey: 'ERP', moduleKey: 'sales', isEnabled: true, isAccessible: true },
        { productKey: 'ERP', moduleKey: 'purchase', isEnabled: false, isAccessible: false },
        { productKey: 'ERP', moduleKey: 'hr', isEnabled: true, isAccessible: true },
        { productKey: 'ERP', moduleKey: 'inventory', isEnabled: true, isAccessible: true },
        { productKey: 'E-COMMERCE', moduleKey: 'ecommerce', isEnabled: true, isAccessible: true },
        { productKey: 'WEBSITE', moduleKey: 'website', isEnabled: true, isAccessible: true },
      ],
    });

    // Custom role with ONLY sales.invoice.view (not customer.view) and NO hr or crm permissions
    const cards = resolveDashboardModuleCards({
      entitlements,
      isPermissionsLoading: false,
      isOwner: false,
      hasPermission: (p) => p === 'sales.invoice.view',
    });

    const byKey = new Map(cards.map((c) => [c.moduleKey, c]));
    assert.equal(byKey.get('sales')?.status, 'operational');
    assert.equal(byKey.get('sales')?.navigable, true);
    assert.equal(byKey.get('sales')?.targetPath, ROUTES.SALES_INVOICES);

    assert.equal(byKey.get('crm')?.status, 'permission_denied');
    assert.equal(byKey.get('crm')?.navigable, false);
    assert.equal(byKey.get('crm')?.targetPath, null);

    assert.equal(byKey.get('purchase')?.status, 'module_disabled');
    assert.equal(byKey.get('purchase')?.navigable, false);
    assert.equal(byKey.get('purchase')?.targetPath, null);

    assert.equal(byKey.get('hr')?.status, 'permission_denied');
    assert.equal(byKey.get('hr')?.navigable, false);

    // Preview modules: inventory & ecommerce never link to dead routes like /workspace
    assert.equal(byKey.get('inventory')?.status, 'preview');
    assert.equal(byKey.get('inventory')?.navigable, false);
    assert.equal(byKey.get('ecommerce')?.status, 'preview');
    assert.equal(byKey.get('ecommerce')?.navigable, false);
    assert.equal(byKey.get('website')?.status, 'preview');
    assert.equal(byKey.get('website')?.targetPath, ROUTES.HOME);
  });

  it('6-7. Enforces expired/restricted workspace blocking and Owner vs Member recovery guidance', () => {
    const expiredEntitlements = makeEntitlements({
      workspaceAccessible: false,
      effectiveStatus: 'EXPIRED',
      modules: [
        { productKey: 'ERP', moduleKey: 'crm', isEnabled: true, isAccessible: false },
        { productKey: 'ERP', moduleKey: 'sales', isEnabled: true, isAccessible: false },
        { productKey: 'ERP', moduleKey: 'purchase', isEnabled: true, isAccessible: false },
        { productKey: 'ERP', moduleKey: 'hr', isEnabled: true, isAccessible: false },
      ],
    });

    const ownerCards = resolveDashboardModuleCards({
      entitlements: expiredEntitlements,
      isPermissionsLoading: false,
      isOwner: true,
      hasPermission: () => true,
    });
    assert.ok(ownerCards.every((c) => c.status === 'workspace_restricted' && c.navigable === false));

    const gates = resolveDashboardDataGates({
      token: 'tok',
      organizationId: '11111111-1111-4111-8111-111111111111',
      isPlatformOwner: false,
      entitlements: expiredEntitlements,
      isPermissionsLoading: false,
      isOwner: true,
      hasPermission: () => true,
    });
    assert.equal(gates.canFetchCrmDashboard, false);

    const ownerNotice = resolveWorkspaceRestrictionNotice({
      workspaceAccessible: false,
      effectiveStatus: 'EXPIRED',
      isOwner: true,
    });
    assert.equal(ownerNotice?.recoveryPath, ROUTES.PLATFORM_SUBSCRIPTION);
    assert.equal(ownerNotice?.recoveryLabel, 'Manage Subscription & Billing');

    const memberNotice = resolveWorkspaceRestrictionNotice({
      workspaceAccessible: false,
      effectiveStatus: 'EXPIRED',
      isOwner: false,
    });
    assert.equal(memberNotice?.recoveryPath, null);
    assert.match(memberNotice?.message || '', /contact your Organization Owner/i);
  });

  it('8-9. Displays multi-currency buckets separately without USD assumptions and supports empty/unknown currency', () => {
    assert.equal(formatDashboardCurrency(null, 'USD'), '—');
    assert.equal(formatDashboardCurrency(250.5, 'USD'), '$250.50');
    assert.equal(formatDashboardCurrency(100, 'UNKNOWN'), '100.00 (UNKNOWN)');
    assert.equal(formatDashboardCurrency(100, ''), '100.00');

    const mixed = resolveCurrencyAggregateDisplay({
      hasMixedCurrencies: true,
      scalarAmount: null,
      buckets: [
        { currency: 'INR', amountDue: 1000 },
        { currency: 'USD', amountDue: 250.5 },
      ],
    });
    assert.equal(mixed.primaryValue, 'Mixed currencies');
    assert.equal(mixed.isMixed, true);
    assert.equal(mixed.buckets.length, 2);

    const singleUnknown = resolveCurrencyAggregateDisplay({
      hasMixedCurrencies: false,
      scalarAmount: 95,
      buckets: [{ currency: 'UNKNOWN', amount: 95 }],
    });
    assert.equal(singleUnknown.primaryValue, '95.00 (UNKNOWN)');
    assert.equal(singleUnknown.isMixed, false);

    const empty = resolveCurrencyAggregateDisplay({
      hasMixedCurrencies: false,
      scalarAmount: 0,
      buckets: [],
      emptyLabel: 'No outstanding balances',
    });
    assert.equal(empty.primaryValue, 'No outstanding balances');
    assert.equal(empty.isEmpty, true);
  });

  it('10-12. Gates activities, notifications, global search, and org cache invalidation cleanly', () => {
    const entitlements = makeEntitlements();

    // Minimal member: notifications + activities only, no CRM/domain permissions
    const minimalGates = resolveDashboardDataGates({
      token: 'tok',
      organizationId: '11111111-1111-4111-8111-111111111111',
      isPlatformOwner: false,
      entitlements,
      isPermissionsLoading: false,
      isOwner: false,
      hasPermission: (p) =>
        p === 'platform.notification.view' || p === 'platform.activity.view',
    });
    assert.equal(minimalGates.canFetchCrmDashboard, false);
    assert.equal(minimalGates.canFetchActivities, true);
    assert.equal(minimalGates.canFetchNotifications, true);
    assert.equal(minimalGates.canFetchOwnerSubscription, false);

    // Custom user with NO notifications/activity permissions triggers zero notification/activity polls
    const lockedOutGates = resolveDashboardDataGates({
      token: 'tok',
      organizationId: '11111111-1111-4111-8111-111111111111',
      isPlatformOwner: false,
      entitlements,
      isPermissionsLoading: false,
      isOwner: false,
      hasPermission: (p) => p === 'sales.invoice.view',
    });
    assert.equal(lockedOutGates.canFetchNotifications, false);
    assert.equal(lockedOutGates.canFetchActivities, false);

    // Entitlement error (e.g. removed membership -> 403) suppresses summary, CRM, activity & notification polls
    const entErrorGates = resolveDashboardDataGates({
      token: 'tok',
      organizationId: '11111111-1111-4111-8111-111111111111',
      isPlatformOwner: false,
      entitlements,
      isEntitlementsError: true,
      isPermissionsLoading: false,
      isOwner: true,
      hasPermission: () => true,
    });
    assert.equal(entErrorGates.canFetchSummary, false);
    assert.equal(entErrorGates.canFetchCrmDashboard, false);
    assert.equal(entErrorGates.canFetchActivities, false);
    assert.equal(entErrorGates.canFetchNotifications, false);

    // Global search never blindly routes a sales-only user to /crm/leads
    const salesOnlySearch = resolveGlobalSearchTarget({
      query: 'test',
      isPlatformOwner: false,
      workspaceAccessible: true,
      isModuleAccessible: (_prod, mod) => mod === 'sales',
      isPermissionsLoading: false,
      isOwner: false,
      hasPermission: (p) => p === 'sales.invoice.view',
    });
    assert.equal(salesOnlySearch, ROUTES.SALES_INVOICES);

    const zeroAccessSearch = resolveGlobalSearchTarget({
      query: 'lead',
      isPlatformOwner: false,
      workspaceAccessible: false,
      isModuleAccessible: () => false,
      isPermissionsLoading: false,
      isOwner: false,
      hasPermission: () => false,
    });
    assert.equal(zeroAccessSearch, null);
  });

  it('13. Controls mobile sidebar closed by default and desktop open by default + anyPermission nav filtering', () => {
    assert.equal(getInitialSidebarOpen(375), false);
    assert.equal(getInitialSidebarOpen(MOBILE_SIDEBAR_BREAKPOINT - 1), false);
    assert.equal(getInitialSidebarOpen(MOBILE_SIDEBAR_BREAKPOINT), true);
    assert.equal(getInitialSidebarOpen(1440), true);
    assert.equal(isMobileViewport(768), true);
    assert.equal(isMobileViewport(1280), false);

    const items = [
      { label: 'Sales Dashboard', anyPermission: ['sales.customer.view', 'sales.invoice.view'] },
      { label: 'Customers', permission: 'sales.customer.view' },
      { label: 'Invoices', permission: 'sales.invoice.view' },
    ];
    const filtered = filterNavItemsByPermission(items, {
      isLoading: false,
      hasPermission: (p) => p === 'sales.invoice.view',
    });
    assert.deepEqual(
      filtered.map((i) => i.label),
      ['Sales Dashboard', 'Invoices']
    );
  });

  it('14. Verifies shell wiring, query invalidation, dead route removal, and HR guard regression', () => {
    const routerSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/app/router/AppRouter.tsx'),
      'utf8'
    );
    const sidebarSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/components/layout/Sidebar.tsx'),
      'utf8'
    );
    const headerSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/components/layout/Header.tsx'),
      'utf8'
    );
    const mainLayoutSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/components/layout/MainLayout.tsx'),
      'utf8'
    );
    const useOrgsSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/features/platform/hooks/useOrganizations.ts'),
      'utf8'
    );
    const useAuthSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/features/auth/hooks/useAuth.ts'),
      'utf8'
    );
    const hrDashSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/features/hr/pages/HrDashboardPage.tsx'),
      'utf8'
    );
    const tenantDashSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/features/dashboard/pages/TenantDashboardPage.tsx'),
      'utf8'
    );

    // AppRouter uses TenantDashboardPage and handles discoverableQuery.isError with Retry
    assert.match(routerSrc, /<TenantDashboardPage \/>/);
    assert.match(routerSrc, /discoverableQuery\.isError/);
    assert.match(routerSrc, /reconciled\.autoSelectOrgId/);
    assert.equal(routerSrc.includes('DashboardHome'), false);

    // Sidebar removes /features, checks isModuleAccessible, wires onClose, preserves Platform Owner gating
    assert.equal(sidebarSrc.includes('Feature Module'), false);
    assert.equal(sidebarSrc.includes('ROUTES.FEATURES'), false);
    assert.match(sidebarSrc, /isModuleAccessible\('ERP', 'crm'\)/);
    assert.match(sidebarSrc, /isModuleAccessible\('ERP', 'sales'\)/);
    assert.match(sidebarSrc, /isModuleAccessible\('ERP', 'hr'\)/);
    assert.match(sidebarSrc, /isModuleAccessible\('ERP', 'purchase'\)/);
    assert.match(sidebarSrc, /onClose\?\.\(\)/);

    // Header gates NotificationBell, Settings, and global search
    assert.match(headerSrc, /\{canViewNotifications && <NotificationBell \/>\}/);
    assert.match(headerSrc, /\{canViewSettings &&/);
    assert.match(headerSrc, /resolveGlobalSearchTarget/);
    assert.equal(headerSrc.includes("navigate('/crm/leads')"), false);

    // MainLayout uses getInitialSidebarOpen & isMobileViewport & passes onClose
    assert.match(mainLayoutSrc, /getInitialSidebarOpen/);
    assert.match(mainLayoutSrc, /onClose=\{\(\) => setSidebarOpen\(false\)\}/);

    // useOrganizations & useAuth invalidate ['dashboard'] on switch/create/account change
    assert.match(useOrgsSrc, /queryKey:\s*\['dashboard'\]/);
    assert.match(useAuthSrc, /queryKey:\s*\['dashboard'\]/);

    // HrDashboardPage gates departments strictly under canViewDepartments (via HR summary in UX-2D Phase 2/3)
    assert.match(hrDashSrc, /canViewDepartments = hasPermission\('hr\.department\.view'\)/);
    assert.match(hrDashSrc, /sections\?\.departments/);
    assert.match(hrDashSrc, /\{canViewDepartments && \(\s*<StatsCard title="Departments" \{\.\.\.departmentsProps\}/);
    assert.equal(hrDashSrc.includes("enabled: canViewEmployees"), false);

    // TenantDashboardPage never calls Owner-only subscription endpoint directly
    assert.equal(tenantDashSrc.includes('useTenantSubscriptionSummary'), false);
    assert.match(tenantDashSrc, /useTenantDashboardSummary/);
    assert.match(tenantDashSrc, /useCrmDashboard\(\{\s*enabled: gates\.canFetchCrmDashboard\s*\}\)/);
    assert.match(tenantDashSrc, /useActivities\(\s*\{ page: 1, limit: 6 \},\s*\{ enabled: gates\.canFetchActivities \}\s*\)/);
    assert.match(tenantDashSrc, /useNotifications\(\s*\{ page: 1, limit: 5 \},\s*\{ enabled: gates\.canFetchNotifications \}\s*\)/);
  });
});
