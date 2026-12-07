import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  evaluateRequireModuleAccess,
  resolveEntitlementQueryViewState,
  tenantSubscriptionKeys,
} from '../../client/src/features/platform/utils/tenantSubscriptionHelpers';
import {
  clearOnboardingState,
  getOnboardingState,
  LEGACY_MODULE_SELECTION_STORAGE_KEY,
  LEGACY_ONBOARDING_STORAGE_KEY,
  ONBOARDING_GUEST_STORAGE_KEY,
  promoteGuestOnboardingToUser,
  saveBusinessInfo,
  saveSelectedModules,
  type StorageLike,
} from '../../client/src/features/onboarding/utils/onboardingStorage';
import type { MemberWorkspaceEntitlementsDto } from '../../client/src/features/platform/types/platform.types';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

function makeEntitlementsDto(
  overrides: Partial<MemberWorkspaceEntitlementsDto> = {}
): MemberWorkspaceEntitlementsDto {
  return {
    organizationId: '11111111-1111-4111-8111-111111111111',
    enforcementEnabled: true,
    workspaceAccessible: true,
    effectiveStatus: 'ACTIVE',
    modules: [
      { productKey: 'ERP', moduleKey: 'crm', isEnabled: true, isAccessible: true },
      { productKey: 'ERP', moduleKey: 'sales', isEnabled: false, isAccessible: false },
    ],
    ...overrides,
  };
}

const catalogPath = path.resolve(
  __dirname,
  '../../client/src/features/onboarding/catalog/erpModules.ts'
);
const businessInfoPath = path.resolve(
  __dirname,
  '../../client/src/features/onboarding/pages/BusinessInfoPage.tsx'
);
const moduleSelectionPath = path.resolve(
  __dirname,
  '../../client/src/features/auth/pages/ModuleSelectionPage.tsx'
);
const customerWorkspacePath = path.resolve(
  __dirname,
  '../../client/src/features/onboarding/pages/CustomerWorkspacePage.tsx'
);
const requireModulePath = path.resolve(
  __dirname,
  '../../client/src/components/common/RequireModule.tsx'
);
const sidebarPath = path.resolve(__dirname, '../../client/src/components/layout/Sidebar.tsx');
const routerPath = path.resolve(__dirname, '../../client/src/app/router/AppRouter.tsx');
const loginFormPath = path.resolve(
  __dirname,
  '../../client/src/features/auth/components/LoginForm.tsx'
);
const useAuthPath = path.resolve(__dirname, '../../client/src/features/auth/hooks/useAuth.ts');
const useOrgsPath = path.resolve(
  __dirname,
  '../../client/src/features/platform/hooks/useOrganizations.ts'
);
const platformConsolePath = path.resolve(
  __dirname,
  '../../client/src/features/platform/pages/PlatformAdminConsolePage.tsx'
);
const createOrgModalPath = path.resolve(
  __dirname,
  '../../client/src/features/platform/components/organizations/CreateOrganizationModal.tsx'
);

describe('UX Onboarding Module Selection — Fixes A through G Tests', () => {
  describe('Fix A — RequireModule access decision semantics', () => {
    it('Allows when enforcement is enabled and module is both enabled and accessible', () => {
      const decision = evaluateRequireModuleAccess({
        queryStatus: 'resolved',
        entitlements: makeEntitlementsDto({ enforcementEnabled: true, workspaceAccessible: true }),
        productKey: 'ERP',
        moduleKey: 'crm',
      });
      assert.deepEqual(decision, { status: 'allow' });
    });

    it('Blocks when enforcement is enabled and isEnabled=true but isAccessible=false', () => {
      const decision = evaluateRequireModuleAccess({
        queryStatus: 'resolved',
        entitlements: makeEntitlementsDto({
          enforcementEnabled: true,
          workspaceAccessible: false,
          effectiveStatus: 'EXPIRED',
          modules: [{ productKey: 'ERP', moduleKey: 'crm', isEnabled: true, isAccessible: false }],
        }),
        productKey: 'ERP',
        moduleKey: 'crm',
      });
      assert.deepEqual(decision, { status: 'blocked', reason: 'subscription_blocked' });
    });

    it('Blocks when enforcement is enabled and isEnabled=false', () => {
      const decision = evaluateRequireModuleAccess({
        queryStatus: 'resolved',
        entitlements: makeEntitlementsDto({ enforcementEnabled: true, workspaceAccessible: true }),
        productKey: 'ERP',
        moduleKey: 'sales',
      });
      assert.deepEqual(decision, { status: 'blocked', reason: 'module_disabled' });
    });

    it('Preserves development/legacy accessibility when enforcement is disabled (enabled allowed, disabled blocked)', () => {
      const allowed = evaluateRequireModuleAccess({
        queryStatus: 'resolved',
        entitlements: makeEntitlementsDto({
          enforcementEnabled: false,
          workspaceAccessible: true,
          effectiveStatus: 'EXPIRED',
          modules: [
            { productKey: 'ERP', moduleKey: 'crm', isEnabled: true, isAccessible: true },
            { productKey: 'ERP', moduleKey: 'sales', isEnabled: false, isAccessible: true },
          ],
        }),
        productKey: 'ERP',
        moduleKey: 'crm',
      });
      assert.deepEqual(allowed, { status: 'allow' });

      const unselectedBlocked = evaluateRequireModuleAccess({
        queryStatus: 'resolved',
        entitlements: makeEntitlementsDto({
          enforcementEnabled: false,
          workspaceAccessible: true,
          modules: [{ productKey: 'ERP', moduleKey: 'sales', isEnabled: false, isAccessible: true }],
        }),
        productKey: 'ERP',
        moduleKey: 'sales',
      });
      assert.deepEqual(unselectedBlocked, { status: 'blocked', reason: 'module_disabled' });
    });

    it('Fails closed when entitlement data or context is missing', () => {
      assert.deepEqual(
        evaluateRequireModuleAccess({
          queryStatus: 'missing_context',
          entitlements: undefined,
          productKey: 'ERP',
          moduleKey: 'crm',
        }),
        { status: 'blocked', reason: 'missing_context' }
      );
      assert.deepEqual(
        evaluateRequireModuleAccess({
          queryStatus: 'resolved',
          entitlements: null,
          productKey: 'ERP',
          moduleKey: 'crm',
        }),
        { status: 'blocked', reason: 'missing_context' }
      );
    });
  });

  describe('Fix B — Entitlement query loading, error, retry, and missing context states', () => {
    it('Distinguishes initial loading, error with no cache, retry fetching, resolved, and missing context', () => {
      assert.equal(
        resolveEntitlementQueryViewState({
          hasContext: false,
          isLoading: false,
          isFetching: false,
          isError: false,
          hasData: false,
        }),
        'missing_context'
      );

      assert.equal(
        resolveEntitlementQueryViewState({
          hasContext: true,
          isLoading: true,
          isFetching: true,
          isError: false,
          hasData: false,
        }),
        'initial_loading'
      );

      // Failed request with no cached data must transition to 'error', never perpetual loading
      assert.equal(
        resolveEntitlementQueryViewState({
          hasContext: true,
          isLoading: false,
          isFetching: false,
          isError: true,
          hasData: false,
        }),
        'error'
      );

      // Retrying error query goes back to loading while fetching, then resolves when data arrives
      assert.equal(
        resolveEntitlementQueryViewState({
          hasContext: true,
          isLoading: false,
          isFetching: true,
          isError: true,
          hasData: false,
        }),
        'initial_loading'
      );

      assert.equal(
        resolveEntitlementQueryViewState({
          hasContext: true,
          isLoading: false,
          isFetching: false,
          isError: false,
          hasData: true,
        }),
        'resolved'
      );

      const requireModSrc = fs.readFileSync(requireModulePath, 'utf8');
      assert.match(requireModSrc, /decision\.status === 'error'/);
      assert.match(requireModSrc, /onClick=\{\(\) => void refetch\(\)\}/);
    });
  });

  describe('Fix D — User-scoped onboarding storage lifecycle and legacy isolation', () => {
    it('Isolates accounts, promotes guest progress on signup, preserves partial failure, and cleans up on logout/completion', () => {
      const storage = new MemoryStorage();

      // Legacy unscoped storage from an earlier session/account must never associate with another user
      storage.setItem(
        LEGACY_ONBOARDING_STORAGE_KEY,
        JSON.stringify({
          selectedModules: ['crm'],
          businessInfo: { companyName: 'Stale Old Corp', businessEmail: 'old@example.com' },
        })
      );
      storage.setItem(LEGACY_MODULE_SELECTION_STORAGE_KEY, JSON.stringify({ erpModules: ['accounting'] }));

      const guestInitial = getOnboardingState(null, storage);
      assert.equal(guestInitial.businessInfo, null);
      assert.equal(storage.getItem(LEGACY_ONBOARDING_STORAGE_KEY), null);
      assert.equal(storage.getItem(LEGACY_MODULE_SELECTION_STORAGE_KEY), null);

      // Guest selects modules & enters partial info, then registers as user-1
      saveSelectedModules(['crm', 'sales', 'accounting' as any], null, storage);
      saveBusinessInfo(
        {
          firstName: 'Ada',
          lastName: 'Lovelace',
          companyName: 'Analytical Engines',
          businessEmail: 'ada@engines.io',
          phoneNumber: '+15550001',
          country: 'United Kingdom',
          language: 'English',
          companySize: '11–50 employees',
          primaryInterest: 'Use it in my company',
        },
        null,
        null,
        storage
      );

      const promoted = promoteGuestOnboardingToUser('user-1', storage);
      assert.equal(promoted.ownerUserId, 'user-1');
      assert.deepEqual(promoted.selectedModules, ['crm', 'sales']); // unsupported 'accounting' stripped
      assert.equal(storage.getItem(ONBOARDING_GUEST_STORAGE_KEY), null);

      // Different user (user-2) does not inherit user-1's onboarding data
      const user2State = getOnboardingState('user-2', storage);
      assert.equal(user2State.businessInfo, null);
      assert.equal(user2State.ownerUserId, 'user-2');

      // user-1's partial progress remains recoverable on retry until org creation succeeds
      const user1Retry = getOnboardingState('user-1', storage);
      assert.equal(user1Retry.businessInfo?.companyName, 'Analytical Engines');

      // Successful completion clears user-1 onboarding data
      clearOnboardingState('user-1', storage);
      assert.equal(getOnboardingState('user-1', storage).businessInfo, null);

      // Global logout cleanup clears all onboarding entries
      saveBusinessInfo(promoted.businessInfo!, null, 'user-1', storage);
      saveSelectedModules(['hr'], null, storage);
      clearOnboardingState(undefined, storage);
      assert.equal(storage.length, 0);
    });
  });

  describe('Fixes C, E, F, G — Route separation, partial recovery, catalog alignment, and cache invalidation', () => {
    it('Guards all public and authenticated onboarding routes against PLATFORM_OWNER', () => {
      const routerSrc = fs.readFileSync(routerPath, 'utf8');
      assert.match(routerSrc, /NonPlatformOwnerRoute/);
      assert.match(routerSrc, /path:\s*'\/onboarding\/modules'[\s\S]*?<NonPlatformOwnerRoute>/);
      assert.match(routerSrc, /onboardingRoutes\.map[\s\S]*?<NonPlatformOwnerRoute>/);
      assert.match(routerSrc, /path:\s*'\/app\/onboarding'[\s\S]*?<NonPlatformOwnerRoute>/);
      assert.match(routerSrc, /to=\{ROUTES\.PLATFORM_ADMIN\}/);
    });

    it('Supports partial-failure recovery notice and duplicate-submit lock in BusinessInfoPage and CreateOrganizationModal', () => {
      const bizSrc = fs.readFileSync(businessInfoPath, 'utf8');
      assert.match(bizSrc, /submitLockRef\.current \|\| isSubmitting/);
      assert.match(bizSrc, /setAuthPartialNotice\(/);
      assert.match(bizSrc, /promoteGuestOnboardingToUser\(/);
      assert.match(bizSrc, /clearOnboardingState\(activeUserId\)/);
      assert.match(bizSrc, /await register\(/);
      assert.match(bizSrc, /await login\(/);
      assert.match(bizSrc, /await createOrganization\(/);

      const modalSrc = fs.readFileSync(createOrgModalPath, 'utf8');
      assert.match(modalSrc, /submitLockRef\.current \|\| isLoading/);
      assert.match(modalSrc, /clearOnboardingState\(user\?\.id\)/);
      assert.match(modalSrc, /selectedModules:\s*toBackendEntitlementPairs\(selectedModules\)/);
    });

    it('Removes unsupported accounting choice and clearly marks preview modules', () => {
      const modSelSrc = fs.readFileSync(moduleSelectionPath, 'utf8');
      assert.equal(modSelSrc.includes("id: 'accounting'"), false);
      assert.match(modSelSrc, /Inventory \(Preview\)/);

      const catalogSrc = fs.readFileSync(catalogPath, 'utf8');
      assert.match(catalogSrc, /id:\s*'inventory'[\s\S]*?availabilityStatus:\s*'preview'/);
      assert.match(catalogSrc, /id:\s*'ecommerce'[\s\S]*?availabilityStatus:\s*'preview'/);
      assert.match(catalogSrc, /website:\s*\{\s*productKey:\s*'WEBSITE',\s*moduleKey:\s*'website'\s*\}/);

      const workspaceSrc = fs.readFileSync(customerWorkspacePath, 'utf8');
      assert.match(workspaceSrc, /availabilityStatus === 'live' \|\| item\.id === 'website'/);
    });

    it('Invalidates org-scoped entitlement queries on login, auth switching, and org actions', () => {
      assert.deepEqual(
        tenantSubscriptionKeys.meEntitlements('org-abc'),
        ['me', 'entitlements', 'org-abc']
      );

      const loginSrc = fs.readFileSync(loginFormPath, 'utf8');
      assert.match(loginSrc, /invalidateQueries\(\{\s*queryKey:\s*\['me',\s*'entitlements'\]\s*\}\)/);

      const useAuthSrc = fs.readFileSync(useAuthPath, 'utf8');
      assert.match(useAuthSrc, /prevUserIdRef\.current !== currentId/);
      assert.match(useAuthSrc, /clearOnboardingState\(\)/);
      assert.match(useAuthSrc, /invalidateQueries\(\{\s*queryKey:\s*\['me',\s*'entitlements'\]\s*\}\)/);

      const useOrgsSrc = fs.readFileSync(useOrgsPath, 'utf8');
      assert.match(useOrgsSrc, /invalidateQueries\(\{\s*queryKey:\s*\['me',\s*'entitlements'\]\s*\}\)/);

      const sidebarSrc = fs.readFileSync(sidebarPath, 'utf8');
      assert.match(sidebarSrc, /useMeEntitlements\(\)/);

      const consoleSrc = fs.readFileSync(platformConsolePath, 'utf8');
      assert.match(consoleSrc, /header:\s*'Active Modules'/);
    });
  });
});
