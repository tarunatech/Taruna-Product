import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import {
  formatAuditPreviewDescription,
  getAuditTargetBadgeVariant,
  getSafeNormalUsersCount,
  getSortedCurrencyMrr,
  MAX_AUDIT_REASON_PREVIEW_CHARS,
  RECENT_AUDIT_PREVIEW_LIMIT,
  SUBSCRIPTION_STATUS_DISPLAY_ORDER,
} from '../../client/src/features/platform/utils/platformOverviewHelpers';
import { shouldAttachOrganizationHeader } from '../../client/src/app/api/organizationHeaderPolicy';
import type {
  GlobalAuditPreviewItemDto,
  GlobalPlatformOverview,
} from '../../client/src/features/platform/types/platformAdmin.types';
import { platformAdminKeys } from '../../client/src/features/platform/utils/platformAdminKeys';

function loadPlatformAdminApiWithMockClient(mockClient: {
  get: (url: string, config?: { params?: Record<string, unknown> }) => Promise<unknown>;
}) {
  const apiModulePath = require.resolve(
    '../../client/src/features/platform/services/platformAdminApi'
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
      platformAdminApi: {
        getOverview: () => Promise<GlobalPlatformOverview>;
        listAuditLogsPreview: (limit?: number) => Promise<GlobalAuditPreviewItemDto[]>;
      };
    };
    return loaded.platformAdminApi;
  } finally {
    modAny._load = originalLoad;
    delete require.cache[apiModulePath];
  }
}

describe('UX-2A — Platform Owner Dashboard Client Helpers, API & UI Contracts', () => {
  it('Computes safe normal user counts and keeps multi-currency MRR sorted and strictly separated', () => {
    assert.equal(
      getSafeNormalUsersCount({
        totalUsers: 25,
        platformOwnersCount: 2,
        normalUsersCount: 23,
      }),
      23
    );

    assert.equal(
      getSafeNormalUsersCount({
        totalUsers: 10,
        platformOwnersCount: 3,
      }),
      7
    );

    const sortedMrr = getSortedCurrencyMrr([
      { currency: 'USD', estimatedMonthlyCents: 25000, activePaidSubscriptionsCount: 2 },
      { currency: 'INR', estimatedMonthlyCents: 500000, activePaidSubscriptionsCount: 1 },
      { currency: 'EUR', estimatedMonthlyCents: 15000, activePaidSubscriptionsCount: 1 },
    ]);

    assert.deepEqual(
      sortedMrr.map((x) => x.currency),
      ['EUR', 'INR', 'USD']
    );
    assert.deepEqual(getSortedCurrencyMrr(undefined), []);
    assert.deepEqual(SUBSCRIPTION_STATUS_DISPLAY_ORDER.map((s) => s.status), [
      'ACTIVE',
      'TRIALING',
      'EXPIRED',
      'CANCELLED',
      'SUSPENDED',
    ]);
  });

  it('Formats global audit activity preview entries meaningfully and truncates long reasons cleanly', () => {
    const known = formatAuditPreviewDescription({
      action: 'SUBSCRIPTION_ASSIGNED',
      targetType: 'SUBSCRIPTION',
      reason: 'Customer upgraded to Growth yearly plan',
    });
    assert.equal(known.headline, 'Assigned subscription plan to organization');
    assert.equal(known.reasonPreview, 'Customer upgraded to Growth yearly plan');

    const longReason = 'R'.repeat(MAX_AUDIT_REASON_PREVIEW_CHARS + 25);
    const unknown = formatAuditPreviewDescription({
      action: 'CUSTOM_PLATFORM_EVENT',
      targetType: 'ORGANIZATION',
      reason: longReason,
    });
    assert.equal(unknown.headline, 'Custom Platform Event');
    assert.equal(unknown.reasonPreview?.length, MAX_AUDIT_REASON_PREVIEW_CHARS + 3);
    assert.ok(unknown.reasonPreview?.endsWith('...'));

    assert.equal(getAuditTargetBadgeVariant('ORGANIZATION'), 'primary');
    assert.equal(getAuditTargetBadgeVariant('SUBSCRIPTION'), 'success');
    assert.equal(getAuditTargetBadgeVariant('PLAN'), 'neutral');
    assert.equal(getAuditTargetBadgeVariant('ENTITLEMENT'), 'warning');
  });

  it('Calls dedicated minimal preview endpoint without x-organization-id and nests preview cache key under auditLogsRoot', async () => {
    assert.equal(shouldAttachOrganizationHeader('/platform/admin/overview'), false);
    assert.equal(shouldAttachOrganizationHeader('/platform/admin/audit-logs/preview?limit=6'), false);

    const rootKey = platformAdminKeys.auditLogsRoot();
    const previewKey = platformAdminKeys.auditLogsPreview(RECENT_AUDIT_PREVIEW_LIMIT);
    assert.deepEqual(previewKey.slice(0, rootKey.length), rootKey);

    const calls: Array<{ url: string; params?: Record<string, unknown> }> = [];
    const fakeOverview: GlobalPlatformOverview = {
      totalOrganizations: 4,
      activeOrganizations: 3,
      suspendedOrganizations: 1,
      totalUsers: 12,
      platformOwnersCount: 1,
      normalUsersCount: 11,
      registeredModulesCount: 4,
      subscriptions: {
        byStatus: { TRIALING: 1, ACTIVE: 2, EXPIRED: 0, CANCELLED: 0, SUSPENDED: 1 },
        organizationsWithoutCurrent: 0,
        trialsExpiringSoonCount: 1,
        trialsExpiringWindowDays: 7,
      },
      plans: { total: 4, active: 3, public: 2 },
      estimatedContractMrrByCurrency: [
        { currency: 'INR', estimatedMonthlyCents: 200000, activePaidSubscriptionsCount: 1 },
        { currency: 'USD', estimatedMonthlyCents: 10000, activePaidSubscriptionsCount: 1 },
      ],
      generatedAt: '2026-12-03T06:00:00.000Z',
    };

    const samplePreview: GlobalAuditPreviewItemDto[] = [
      {
        id: 'audit-1',
        actorUserId: 'user-1',
        actorEmailSnapshot: 'platform@taruna.com',
        action: 'PLAN_CREATED',
        targetType: 'PLAN',
        targetOrganizationId: null,
        reason: 'Created Pro Plan',
        createdAt: '2026-12-03T06:00:00.000Z',
      },
    ];

    const api = loadPlatformAdminApiWithMockClient({
      get: async (url, config) => {
        calls.push({ url, params: config?.params });
        if (url === '/platform/admin/overview') {
          return { data: { data: fakeOverview } };
        }
        return { data: { data: samplePreview } };
      },
    });

    const overview = await api.getOverview();
    assert.equal(overview.plans.total, 4);
    assert.equal(overview.estimatedContractMrrByCurrency.length, 2);

    const auditPreview = await api.listAuditLogsPreview(RECENT_AUDIT_PREVIEW_LIMIT);
    assert.equal(auditPreview.length, 1);
    assert.equal(auditPreview[0].action, 'PLAN_CREATED');
    assert.equal(calls[0].url, '/platform/admin/overview');
    assert.equal(calls[1].url, '/platform/admin/audit-logs/preview');
    assert.equal(calls[1].params?.limit, 6);
  });

  it('Verifies PlatformAdminConsolePage uses usePlatformAuditPreview, loading skeletons, partial failures, empty states, and MRR disclosure', () => {
    const pageSrc = fs.readFileSync(
      path.resolve(__dirname, '../../client/src/features/platform/pages/PlatformAdminConsolePage.tsx'),
      'utf8'
    );

    // Loading skeletons
    assert.ok(pageSrc.includes('Loading platform telemetry cards'));
    assert.ok(pageSrc.includes('Loading recent global audit activity'));
    assert.ok(pageSrc.includes('SkeletonBlock'));

    // Independent partial-failure & retry states
    assert.ok(pageSrc.includes('Retry Overview'));
    assert.ok(pageSrc.includes('Retry Activity Feed'));
    assert.ok(pageSrc.includes('Retry Organizations'));

    // Empty states & clear Estimated Contract MRR disclaimer
    assert.ok(pageSrc.includes('Estimated Contract MRR (by Currency)'));
    assert.ok(pageSrc.includes('Not collected cash revenue.'));
    assert.ok(pageSrc.includes('No eligible active paid contracts yet for Estimated Contract MRR.'));
    assert.ok(pageSrc.includes('No global platform audit events have been recorded yet.'));

    // Link to full global audit logs & dedicated minimal preview hook
    assert.ok(pageSrc.includes('View Full Audit Log'));
    assert.ok(pageSrc.includes('ROUTES.PLATFORM_ADMIN_AUDIT_LOGS'));
    assert.ok(pageSrc.includes('usePlatformAuditPreview(RECENT_AUDIT_PREVIEW_LIMIT)'));
  });
});
