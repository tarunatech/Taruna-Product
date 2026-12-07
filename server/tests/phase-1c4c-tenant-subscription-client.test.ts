import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import {
  buildTenantSubscriptionHistoryParams,
  classifySubscriptionSummaryError,
  DEFAULT_TENANT_HISTORY_PAGE_SIZE,
  getTenantEntitlementDisplay,
  getTenantRecoveryPresentation,
  MAX_TENANT_HISTORY_PAGE_SIZE,
  resolveSelectedSubscriptionOrgId,
  shouldShowTenantSubscriptionNav,
  TENANT_CANONICAL_ENTITLEMENT_DISPLAY,
  tenantSubscriptionKeys,
} from '../../client/src/features/platform/utils/tenantSubscriptionHelpers';
import { extractApiError } from '../../client/src/utils/apiError';
import type {
  DiscoverableUserOrganization,
  TenantSubscriptionHistoryItemDto,
  TenantSubscriptionHistoryResult,
  TenantSubscriptionRecoveryDto,
  TenantSubscriptionSummaryDto,
} from '../../client/src/features/platform/types/platform.types';

interface RecordedGetCall {
  url: string;
  params?: Record<string, unknown>;
}

function loadOrganizationApiWithMockClient(mockClient: {
  get: (url: string, config?: { params?: Record<string, unknown> }) => Promise<unknown>;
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
    if (request === '@/app/api/apiClient' || request.endsWith('app/api/apiClient')) {
      return { apiClient: mockClient };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require(apiModulePath) as {
      organizationApi: {
        listDiscoverable: () => Promise<DiscoverableUserOrganization[]>;
        getSubscriptionSummary: (orgId: string) => Promise<TenantSubscriptionSummaryDto>;
        getSubscriptionHistory: (
          orgId: string,
          query?: { page?: number; limit?: number }
        ) => Promise<TenantSubscriptionHistoryResult>;
      };
    };
    return loaded.organizationApi;
  } finally {
    modAny._load = originalLoad;
    delete require.cache[apiModulePath];
  }
}

function makeHistoryItem(
  overrides: Partial<TenantSubscriptionHistoryItemDto> = {}
): TenantSubscriptionHistoryItemDto {
  return {
    planCode: 'PRO_MONTHLY',
    planName: 'Pro Plan',
    billingCycle: 'MONTHLY',
    currency: 'USD',
    priceCents: 4900,
    status: 'ACTIVE',
    isCurrent: true,
    cancelAtPeriodEnd: false,
    trialStartsAt: null,
    trialEndsAt: null,
    currentPeriodStart: '2026-12-01T00:00:00.000Z',
    currentPeriodEnd: '2027-01-01T00:00:00.000Z',
    cancellationRequestedAt: null,
    cancellationEffectiveAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeRecovery(
  overrides: Partial<TenantSubscriptionRecoveryDto> = {}
): TenantSubscriptionRecoveryDto {
  return {
    effectiveState: 'ACTIVE',
    canAccessWorkspace: true,
    blockCode: null,
    summaryMessage: 'Your organization subscription is active and workspace access is enabled.',
    nextSteps: ['No action required; all entitled workspace modules are currently active.'],
    reason: null,
    requiresPlatformAdminSupport: false,
    isLegacyActive: false,
    isTrialing: false,
    isScheduledForCancellation: false,
    ...overrides,
  };
}

describe('Phase 1C.4c — Tenant Subscription & Billing Client Tests', () => {
  describe('1. Organization Discovery, Summary & History API Contracts', () => {
    it('Calls GET /organizations?includeSuspended=true, GET /organizations/:id/subscription, and paginated GET /organizations/:id/subscription/history', async () => {
      const calls: RecordedGetCall[] = [];
      const discoverablePayload: DiscoverableUserOrganization[] = [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Active Workspace',
          slug: 'active-workspace',
          currency: 'USD',
          timezone: 'UTC',
          status: 'ACTIVE',
          membershipStatus: 'ACTIVE',
          joinedAt: '2026-01-01T00:00:00.000Z',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'Suspended Recovery Org',
          slug: 'suspended-recovery',
          status: 'SUSPENDED',
        },
      ];
      const summaryPayload: TenantSubscriptionSummaryDto = {
        organization: {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'Suspended Recovery Org',
          slug: 'suspended-recovery',
          status: 'SUSPENDED',
        },
        enforcementEnabled: false,
        effectiveStatus: 'SUSPENDED',
        subscription: null,
        entitlements: TENANT_CANONICAL_ENTITLEMENT_DISPLAY.map((pair) => ({
          productKey: pair.productKey,
          moduleKey: pair.moduleKey,
          isEnabled: false,
          source: null,
        })),
        recovery: makeRecovery({
          effectiveState: 'ORGANIZATION_SUSPENDED',
          canAccessWorkspace: false,
          blockCode: 'ORGANIZATION_SUSPENDED',
          requiresPlatformAdminSupport: true,
        }),
      };
      const historyPayload: TenantSubscriptionHistoryItemDto[] = [makeHistoryItem()];

      const api = loadOrganizationApiWithMockClient({
        get: async (url, config) => {
          calls.push({ url, params: config?.params });
          if (url === '/organizations') {
            return { data: { success: true, statusCode: 200, data: discoverablePayload } };
          }
          if (url.endsWith('/subscription')) {
            return { data: { success: true, statusCode: 200, data: summaryPayload } };
          }
          if (url.endsWith('/subscription/history')) {
            return {
              data: {
                success: true,
                statusCode: 200,
                data: historyPayload,
                meta: { page: 2, limit: 50, total: 51, totalPages: 2 },
              },
            };
          }
          throw new Error(`Unexpected URL ${url}`);
        },
      });

      const orgs = await api.listDiscoverable();
      assert.equal(orgs.length, 2);
      assert.equal(orgs[1].status, 'SUSPENDED');

      const summary = await api.getSubscriptionSummary('22222222-2222-4222-8222-222222222222');
      assert.equal(summary.organization.id, '22222222-2222-4222-8222-222222222222');
      assert.equal(summary.entitlements.length, 7);

      const history = await api.getSubscriptionHistory(
        '22222222-2222-4222-8222-222222222222',
        { page: 2, limit: 99 } // clamped cleanly to 50
      );
      assert.equal(history.items.length, 1);
      assert.deepEqual(history.meta, { page: 2, limit: 50, total: 51, totalPages: 2 });

      assert.deepEqual(calls, [
        { url: '/organizations', params: { includeSuspended: 'true' } },
        { url: '/organizations/22222222-2222-4222-8222-222222222222/subscription', params: undefined },
        {
          url: '/organizations/22222222-2222-4222-8222-222222222222/subscription/history',
          params: { page: 2, limit: 50 },
        },
      ]);
      assert.deepEqual(buildTenantSubscriptionHistoryParams({}), {
        page: 1,
        limit: DEFAULT_TENANT_HISTORY_PAGE_SIZE,
      });
      assert.equal(MAX_TENANT_HISTORY_PAGE_SIZE, 50);
    });
  });

  describe('2. Organization Selection, Suspended Owner Nav & Route Guard Independence', () => {
    it('Selects active or suspended org cleanly without modifying active_org_id and handles disappearing orgs', () => {
      const orgA: DiscoverableUserOrganization = {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Active Org',
        slug: 'active-org',
        currency: 'USD',
        timezone: 'UTC',
        status: 'ACTIVE',
        membershipStatus: 'ACTIVE',
        joinedAt: '2026-01-01T00:00:00.000Z',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };
      const orgSusp: DiscoverableUserOrganization = {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Suspended Org',
        slug: 'suspended-org',
        status: 'SUSPENDED',
      };

      // Prefers suspended manually selected org even while activeOrgId points elsewhere
      assert.equal(
        resolveSelectedSubscriptionOrgId({
          discoverableOrgs: [orgA, orgSusp],
          activeOrgId: orgA.id,
          currentSelectedOrgId: orgSusp.id,
        }),
        orgSusp.id
      );

      // Falls back safely when selected org disappears from list
      assert.equal(
        resolveSelectedSubscriptionOrgId({
          discoverableOrgs: [orgA],
          activeOrgId: null,
          currentSelectedOrgId: orgSusp.id,
        }),
        orgA.id
      );

      assert.equal(
        resolveSelectedSubscriptionOrgId({
          discoverableOrgs: [],
          activeOrgId: orgA.id,
          currentSelectedOrgId: orgA.id,
        }),
        null
      );

      // Nav visibility: visible for Owners or suspended-org Owners, hidden for active non-Owner Members
      assert.equal(shouldShowTenantSubscriptionNav({ isOwner: true, discoverableOrgs: [orgA] }), true);
      assert.equal(
        shouldShowTenantSubscriptionNav({ isOwner: false, discoverableOrgs: [orgA, orgSusp] }),
        true
      );
      assert.equal(shouldShowTenantSubscriptionNav({ isOwner: false, discoverableOrgs: [orgA] }), false);

      const pageSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/pages/TenantSubscriptionPage.tsx'),
        'utf8'
      );
      assert.equal(pageSrc.includes('setCurrentOrganizationId'), false);

      const routesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/routes.tsx'),
        'utf8'
      );
      const subRouteSlice = routesSrc.slice(
        routesSrc.indexOf("path: 'platform/subscription'") - 180,
        routesSrc.indexOf("path: 'platform/subscription'") + 120
      );
      assert.ok(subRouteSlice.includes('<TenantSubscriptionPage />'));
      assert.equal(subRouteSlice.includes('<RoutePermissionGuard'), false);
    });
  });

  describe('3. Recovery States, Corrupt Integrity Error Classification, Enforcement Flag & 7 Entitlements', () => {
    it('Classifies 403 non-Owner, 500 SUBSCRIPTION_INTEGRITY_ERROR, and transient 500 separately', () => {
      const forbidden = classifySubscriptionSummaryError({
        response: {
          status: 403,
          data: { error: { code: 'FORBIDDEN', message: 'Owner role required' } },
        },
      });
      assert.equal(forbidden.kind, 'FORBIDDEN_NOT_OWNER');

      const corrupt = classifySubscriptionSummaryError({
        response: {
          status: 500,
          data: {
            error: {
              code: 'SUBSCRIPTION_INTEGRITY_ERROR',
              message: 'Organization subscription state failed integrity verification.',
            },
          },
        },
      });
      assert.equal(corrupt.kind, 'INTEGRITY_ERROR');

      const generic500 = classifySubscriptionSummaryError({
        response: {
          status: 500,
          data: {
            error: { code: 'INTERNAL_SERVER_ERROR', message: 'Database connection lost' },
          },
        },
      });
      assert.equal(generic500.kind, 'TRANSIENT_ERROR');
      assert.equal(extractApiError({ response: { status: 403, data: { error: { message: 'Denied' } } } }).statusCode, 403);
    });

    it('Maps all 7 recovery states and treats enforcementEnabled=false as informational', () => {
      const states = [
        'TRIALING',
        'ACTIVE',
        'EXPIRED',
        'CANCELLED',
        'SUBSCRIPTION_SUSPENDED',
        'ORGANIZATION_SUSPENDED',
        'MISSING',
      ] as const;

      for (const state of states) {
        const canAccess = state === 'TRIALING' || state === 'ACTIVE';
        const infoPresentation = getTenantRecoveryPresentation(
          makeRecovery({
            effectiveState: state,
            canAccessWorkspace: canAccess,
            requiresPlatformAdminSupport:
              state === 'ORGANIZATION_SUSPENDED' ||
              state === 'SUBSCRIPTION_SUSPENDED' ||
              state === 'MISSING',
          }),
          false
        );
        assert.ok(infoPresentation.stateLabel.length > 0);
        assert.ok(infoPresentation.enforcementNote);
        if (!canAccess && state !== 'ORGANIZATION_SUSPENDED') {
          assert.match(infoPresentation.workspaceAccessLabel, /Informational/i);
        }

        const enforcedPresentation = getTenantRecoveryPresentation(
          makeRecovery({
            effectiveState: state,
            canAccessWorkspace: canAccess,
          }),
          true
        );
        assert.equal(enforcedPresentation.enforcementNote, null);
      }
    });

    it('Maps all seven canonical product/module pairs and keeps tenant UI free of internal fields and fake billing/mutation controls', () => {
      assert.equal(TENANT_CANONICAL_ENTITLEMENT_DISPLAY.length, 7);
      const erpCount = TENANT_CANONICAL_ENTITLEMENT_DISPLAY.filter(
        (d) => d.groupLabel === 'ERP'
      ).length;
      const standaloneCount = TENANT_CANONICAL_ENTITLEMENT_DISPLAY.filter(
        (d) => d.groupLabel === 'Standalone Products'
      ).length;
      assert.equal(erpCount, 5);
      assert.equal(standaloneCount, 2);

      for (const pair of TENANT_CANONICAL_ENTITLEMENT_DISPLAY) {
        const resolved = getTenantEntitlementDisplay({
          productKey: pair.productKey,
          moduleKey: pair.moduleKey,
        });
        assert.equal(resolved.moduleLabel, pair.moduleLabel);
      }

      const uiFiles = [
        '../../client/src/features/platform/pages/TenantSubscriptionPage.tsx',
        '../../client/src/features/platform/components/subscription/TenantRecoveryBanner.tsx',
        '../../client/src/features/platform/components/subscription/TenantSubscriptionOverviewCard.tsx',
        '../../client/src/features/platform/components/subscription/TenantEntitlementsCard.tsx',
        '../../client/src/features/platform/components/subscription/TenantSubscriptionHistoryCard.tsx',
      ];

      const forbiddenTokens = [
        'overrideReason',
        'updatedByUserId',
        'backfillBatchId',
        'entitlementsSnapshot',
        'cancellationReason',
        'suspensionReason',
        'preSuspensionStatus',
        'supersededAt',
        'diagnosticReason',
        'Upgrade Plan',
        'Cancel Subscription',
        'Pay Now',
        'Stripe',
        'Razorpay',
      ];

      for (const relPath of uiFiles) {
        const src = fs.readFileSync(path.resolve(__dirname, relPath), 'utf8');
        for (const token of forbiddenTokens) {
          assert.equal(
            src.includes(token),
            false,
            `Unexpected forbidden or non-approved token "${token}" found in ${relPath}`
          );
        }
      }
    });
  });

  describe('4. Query Keys & Cache Isolation', () => {
    it('Uses isolated tenant query keys with retry: false and no optimistic/global cache mutations', () => {
      assert.deepEqual(tenantSubscriptionKeys.discoverableOrganizations(), [
        'tenant',
        'organizations',
        'discoverable',
      ]);
      assert.deepEqual(tenantSubscriptionKeys.subscriptionSummary('org-abc'), [
        'tenant',
        'subscription',
        'org-abc',
      ]);
      assert.deepEqual(tenantSubscriptionKeys.subscriptionHistory('org-abc', 2, 25), [
        'tenant',
        'subscription-history',
        'org-abc',
        2,
        25,
      ]);

      const hookSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/hooks/useTenantSubscription.ts'),
        'utf8'
      );
      assert.ok(hookSrc.includes('retry: false'));
      assert.equal(hookSrc.includes('invalidateQueries'), false);
      assert.equal(hookSrc.includes('setQueryData'), false);
      assert.equal(hookSrc.includes('onMutate'), false);
    });
  });
});
