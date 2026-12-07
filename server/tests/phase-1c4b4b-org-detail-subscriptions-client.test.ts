import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  adaptOrganizationSubscriptionsResponse,
  buildAssignPlanPayload,
  buildPlansQueryParams,
  buildReasonActionPayload,
  buildRenewSubscriptionPayload,
  formatRestoreOutcomeMessage,
  getAssignPlanAllowedCycles,
  getInvalidationKeysForMutation,
  getLifecycleActionAvailability,
  getLifecycleInvalidationKeys,
  isPlanAssignable,
  isPlanRenewable,
} from '../../client/src/features/platform/utils/subscriptionLifecycleHelpers';
import { platformAdminKeys } from '../../client/src/features/platform/utils/platformAdminKeys';
import { shouldAttachOrganizationHeader } from '../../client/src/app/api/organizationHeaderPolicy';
import { validateReasonInput } from '../../client/src/utils/reasonValidation';
import type {
  AdminOrgDetailDto,
  AdminPlanDto,
  AdminSubscriptionDetailDto,
  AdminSubscriptionMutationResultDto,
} from '../../client/src/features/platform/types/platformAdmin.types';

function makePlan(overrides: Partial<AdminPlanDto> = {}): AdminPlanDto {
  return {
    id: 'plan-1',
    code: 'PRO_MONTHLY',
    name: 'Pro Plan',
    description: null,
    currency: 'USD',
    priceMonthlyCents: 4900,
    priceYearlyCents: 49000,
    trialDays: 14,
    defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
    limits: {},
    isActive: true,
    isDefaultTrial: false,
    isPublic: true,
    isSystemPlan: false,
    activeSubscriberCount: 0,
    totalSubscriberCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeSub(overrides: Partial<AdminSubscriptionDetailDto> = {}): AdminSubscriptionDetailDto {
  return {
    id: 'sub-1',
    planId: 'plan-1',
    planCode: 'PRO_MONTHLY',
    planName: 'Pro Plan',
    billingCycle: 'MONTHLY',
    currency: 'USD',
    priceCents: 4900,
    trialDays: 0,
    status: 'ACTIVE',
    effectiveStatus: 'ACTIVE',
    preSuspensionStatus: null,
    isCurrent: true,
    cancelAtPeriodEnd: false,
    trialStartsAt: null,
    trialEndsAt: null,
    currentPeriodStart: '2026-12-01T00:00:00.000Z',
    currentPeriodEnd: '2027-01-01T00:00:00.000Z',
    cancellationRequestedAt: null,
    cancellationEffectiveAt: null,
    endedAt: null,
    suspendedAt: null,
    supersededAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Phase 1C.4b.4b — Organization Detail & Subscription Lifecycle Client Tests', () => {
  describe('1. Response & Pagination Envelope Adaptation', () => {
    it('Preserves top-level meta from /organizations/:organizationId/subscriptions alongside VALID, MISSING, and CORRUPT payloads', () => {
      const adapted = adaptOrganizationSubscriptionsResponse(
        {
          data: {
            organization: { id: 'org-1', name: 'Acme', slug: 'acme', status: 'ACTIVE' },
            integrity: { status: 'VALID', valid: true, code: null, message: null },
            currentSubscription: makeSub(),
            effectiveStatus: 'ACTIVE',
            history: [makeSub()],
          },
          meta: { page: 2, limit: 10, total: 14, totalPages: 2 },
        },
        1,
        10
      );

      assert.equal(adapted.data.organization.id, 'org-1');
      assert.equal(adapted.data.currentSubscription?.planCode, 'PRO_MONTHLY');
      assert.deepEqual(adapted.meta, { page: 2, limit: 10, total: 14, totalPages: 2 });

      const missingAdapted = adaptOrganizationSubscriptionsResponse(
        {
          data: {
            organization: { id: 'org-2', name: 'Bare', slug: 'bare', status: 'ACTIVE' },
            integrity: {
              status: 'MISSING',
              valid: false,
              code: 'SUBSCRIPTION_REQUIRED',
              message: 'No subscription record exists for this organization.',
            },
            currentSubscription: null,
            effectiveStatus: 'MISSING',
            history: [],
          },
          meta: null,
        },
        1,
        10
      );
      assert.equal(missingAdapted.data.integrity.status, 'MISSING');
      assert.equal(missingAdapted.meta.total, 0);
      assert.equal(missingAdapted.meta.totalPages, 1);

      const corruptAdapted = adaptOrganizationSubscriptionsResponse(
        {
          data: {
            organization: { id: 'org-3', name: 'Broken', slug: 'broken', status: 'ACTIVE' },
            integrity: {
              status: 'CORRUPT',
              valid: false,
              code: 'SUBSCRIPTION_INTEGRITY_ERROR',
              message: 'Failed integrity verification.',
            },
            currentSubscription: null,
            effectiveStatus: 'INVALID',
            history: [],
          },
          meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
        },
        1,
        10
      );
      assert.equal(corruptAdapted.data.integrity.status, 'CORRUPT');
      assert.equal(corruptAdapted.data.effectiveStatus, 'INVALID');
    });

    it('Shapes AdminOrgDetailDto cleanly with memberships, entitlements, and recentAuditLogs', () => {
      const sampleDetail: AdminOrgDetailDto = {
        organization: {
          id: 'org-1',
          name: 'Acme',
          slug: 'acme',
          currency: 'USD',
          timezone: 'UTC',
          status: 'ACTIVE',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        membershipSummary: {
          totalMembers: 2,
          activeMembers: 2,
          owners: [],
          members: [],
        },
        subscriptionIntegrity: { status: 'VALID', valid: true, code: null, message: null },
        currentSubscription: null,
        entitlements: [
          {
            productKey: 'ERP',
            moduleKey: 'sales',
            isEnabled: true,
            source: 'PLAN',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        subscriptionHistory: [],
        recentAuditLogs: [],
      };
      assert.equal(sampleDetail.membershipSummary.totalMembers, 2);
      assert.equal(sampleDetail.entitlements[0].source, 'PLAN');
    });
  });

  describe('2. Query Serialization, Org ID Keying & Payload Builders', () => {
    it('Serializes plan query filters accurately for backend listPlansQuerySchema', () => {
      const params = buildPlansQueryParams({
        page: 1,
        limit: 100,
        isActive: true,
        isPublic: false,
        search: '  starter  ',
      });
      assert.deepEqual(params, {
        page: 1,
        limit: 100,
        isActive: 'true',
        isPublic: 'false',
        search: 'starter',
      });
    });

    it('Includes organizationId and normalized query params in React Query keys', () => {
      assert.deepEqual(platformAdminKeys.organizationDetail('org-1'), [
        'platform',
        'admin',
        'organization-detail',
        'org-1',
      ]);
      assert.deepEqual(
        platformAdminKeys.organizationSubscriptions('org-1', { page: 3, limit: 10 }),
        ['platform', 'admin', 'organization-subscriptions', 'org-1', { page: 3, limit: 10 }]
      );
      // Must not sit under organizationsListRoot prefix
      const listRootPrefix = JSON.stringify(platformAdminKeys.organizationsListRoot());
      const detailStr = JSON.stringify(platformAdminKeys.organizationDetail('org-1'));
      assert.equal(detailStr.startsWith(listRootPrefix.slice(0, -1)), false);
    });

    it('Builds exact assign-plan payloads (never sends trialDays or TRIAL periodEnd; trims reason)', () => {
      const trialPayload = buildAssignPlanPayload({
        planId: 'free-trial-id',
        billingCycle: 'TRIAL',
        startAt: '2026-12-10T00:00:00Z',
        periodEnd: '2027-01-10T00:00:00Z',
        reason: '  Initial onboarding trial  ',
      });
      assert.deepEqual(trialPayload, {
        planId: 'free-trial-id',
        billingCycle: 'TRIAL',
        startAt: '2026-12-10T00:00:00.000Z',
        reason: 'Initial onboarding trial',
      });
      assert.equal('periodEnd' in trialPayload, false);
      assert.equal('trialDays' in trialPayload, false);

      const paidPayload = buildAssignPlanPayload({
        planId: 'pro-plan-id',
        billingCycle: 'MONTHLY',
        startAt: '   ',
        periodEnd: '2027-01-15T12:00:00Z',
        reason: '  Upgraded to Pro Monthly  ',
      });
      assert.deepEqual(paidPayload, {
        planId: 'pro-plan-id',
        billingCycle: 'MONTHLY',
        periodEnd: '2027-01-15T12:00:00.000Z',
        reason: 'Upgraded to Pro Monthly',
      });
      assert.equal('startAt' in paidPayload, false);
    });

    it('Builds exact renew and reason-only lifecycle payloads', () => {
      const renewKeepPlan = buildRenewSubscriptionPayload({
        planId: '   ',
        billingCycle: 'YEARLY',
        startAt: '',
        periodEnd: '',
        reason: '  Annual renewal confirmed  ',
      });
      assert.deepEqual(renewKeepPlan, {
        billingCycle: 'YEARLY',
        reason: 'Annual renewal confirmed',
      });
      assert.equal('planId' in renewKeepPlan, false);

      const renewSwitchPlan = buildRenewSubscriptionPayload({
        planId: 'pro-plan-id',
        billingCycle: 'MONTHLY',
        startAt: '2027-01-01T00:00:00Z',
        periodEnd: '2027-02-01T00:00:00Z',
        reason: 'Switch plan on renewal',
      });
      assert.deepEqual(renewSwitchPlan, {
        planId: 'pro-plan-id',
        billingCycle: 'MONTHLY',
        startAt: '2027-01-01T00:00:00.000Z',
        periodEnd: '2027-02-01T00:00:00.000Z',
        reason: 'Switch plan on renewal',
      });

      assert.deepEqual(buildReasonActionPayload('  Contract cancelled  '), {
        reason: 'Contract cancelled',
      });
      assert.equal(validateReasonInput('   ').valid, false);
      assert.equal(validateReasonInput('valid reason').valid, true);
    });
  });

  describe('3. Trial Constraints, Lifecycle Visibility & Restore Outcome Messaging', () => {
    it('Restricts TRIAL assignment strictly to FREE_TRIAL with zero history, and rejects inactive/LEGACY_ACTIVE plans', () => {
      const freeTrial = makePlan({ id: 'ft', code: 'FREE_TRIAL', isSystemPlan: true });
      const legacy = makePlan({ id: 'leg', code: 'LEGACY_ACTIVE', isSystemPlan: true });
      const starter = makePlan({ id: 'st', code: 'STARTER', isSystemPlan: false, isActive: true });
      const inactive = makePlan({ id: 'in', code: 'OLD', isSystemPlan: false, isActive: false });

      assert.deepEqual(getAssignPlanAllowedCycles(freeTrial, false), ['TRIAL']);
      assert.deepEqual(getAssignPlanAllowedCycles(freeTrial, true), []);
      assert.equal(isPlanAssignable(freeTrial, false), true);
      assert.equal(isPlanAssignable(freeTrial, true), false);

      assert.equal(isPlanAssignable(legacy, false), false);
      assert.equal(isPlanAssignable(inactive, false), false);
      assert.equal(isPlanAssignable(starter, true), true);
      assert.deepEqual(getAssignPlanAllowedCycles(starter, true), ['MONTHLY', 'YEARLY']);

      assert.equal(isPlanRenewable(freeTrial), false);
      assert.equal(isPlanRenewable(legacy), false);
      assert.equal(isPlanRenewable(inactive), false);
      assert.equal(isPlanRenewable(starter), true);
    });

    it('Hides unsafe lifecycle actions on CORRUPT state and formats exact backend restore outcomes', () => {
      const corruptAvail = getLifecycleActionAvailability('CORRUPT', makeSub(), 'INVALID');
      assert.equal(corruptAvail.corruptBlocked, true);
      assert.equal(corruptAvail.canAssignPlan, false);
      assert.equal(corruptAvail.canRenew, false);
      assert.equal(corruptAvail.canCancelImmediate, false);
      assert.equal(corruptAvail.canScheduleCancel, false);
      assert.equal(corruptAvail.canSuspendSubscription, false);
      assert.equal(corruptAvail.canRestoreSubscription, false);

      const suspendedAvail = getLifecycleActionAvailability(
        'VALID',
        makeSub({ status: 'SUSPENDED', preSuspensionStatus: 'ACTIVE' }),
        'SUSPENDED'
      );
      assert.equal(suspendedAvail.canAssignPlan, false);
      assert.equal(suspendedAvail.canRenew, false);
      assert.equal(suspendedAvail.canRestoreSubscription, true);
      assert.equal(suspendedAvail.canCancelImmediate, true);

      const makeRestoreResult = (
        status: AdminSubscriptionDetailDto['status'],
        effectiveStatus: AdminSubscriptionDetailDto['effectiveStatus']
      ): AdminSubscriptionMutationResultDto => ({
        organization: { id: 'org-1', name: 'Acme', slug: 'acme', status: 'ACTIVE' },
        subscription: makeSub({ status, effectiveStatus }),
      });

      assert.match(formatRestoreOutcomeMessage(makeRestoreResult('EXPIRED', 'EXPIRED')), /EXPIRED/);
      assert.match(
        formatRestoreOutcomeMessage(makeRestoreResult('CANCELLED', 'CANCELLED')),
        /CANCELLED/
      );
      assert.match(
        formatRestoreOutcomeMessage(makeRestoreResult('TRIALING', 'TRIALING')),
        /TRIALING.*not modified/i
      );
    });
  });

  describe('4. Targeted Invalidation, No Optimistic Updates & Route/Header Isolation', () => {
    it('Computes targeted invalidation keys accurately for all seven mutations without global invalidate-all', () => {
      const orgDetail = JSON.stringify(platformAdminKeys.organizationDetail('org-99'));
      const orgSubs = JSON.stringify(platformAdminKeys.organizationSubscriptionsRoot('org-99'));
      const auditLogs = JSON.stringify(platformAdminKeys.auditLogsRoot());
      const overview = JSON.stringify(platformAdminKeys.overview());
      const directory = JSON.stringify(platformAdminKeys.organizationsListRoot());
      const plans = JSON.stringify(platformAdminKeys.plansRoot());

      const toSet = (keys: readonly (readonly unknown[])[]) =>
        new Set(keys.map((k) => JSON.stringify(k)));

      // 1. updateOrganizationStatus affects overview, directory, detail, subscriptions (org.status), and auditLogs
      assert.deepEqual(
        toSet(getInvalidationKeysForMutation('updateOrganizationStatus', 'org-99')),
        new Set([orgDetail, orgSubs, auditLogs, overview, directory])
      );

      // 2-3. assignPlan and renewSubscription affect detail, subscriptions, plans (subscriber counts), and auditLogs
      for (const mut of ['assignPlan', 'renewSubscription'] as const) {
        assert.deepEqual(
          toSet(getInvalidationKeysForMutation(mut, 'org-99')),
          new Set([orgDetail, orgSubs, auditLogs, plans])
        );
      }

      // 4-7. cancel, scheduleCancel, suspend, restore affect detail, subscriptions, and auditLogs only
      for (const mut of [
        'cancelSubscription',
        'scheduleSubscriptionCancellation',
        'suspendSubscription',
        'restoreSubscription',
      ] as const) {
        assert.deepEqual(
          toSet(getInvalidationKeysForMutation(mut, 'org-99')),
          new Set([orgDetail, orgSubs, auditLogs])
        );
      }

      const hooksSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/hooks/usePlatformAdmin.ts'),
        'utf8'
      );
      for (const hookCall of [
        "getInvalidationKeysForMutation('updateOrganizationStatus'",
        "getInvalidationKeysForMutation('assignPlan'",
        "getInvalidationKeysForMutation('renewSubscription'",
        "getInvalidationKeysForMutation('cancelSubscription'",
        'getInvalidationKeysForMutation(\n          \'scheduleSubscriptionCancellation\'',
        "getInvalidationKeysForMutation('suspendSubscription'",
        "getInvalidationKeysForMutation('restoreSubscription'",
      ]) {
        assert.ok(hooksSrc.includes(hookCall), `Expected hook wiring for ${hookCall}`);
      }
      assert.equal(getLifecycleInvalidationKeys('org-99', {}).length, 3);
    });

    it('Keeps x-organization-id stripped on all new /platform/admin/* routes and keeps placeholders & guards intact', () => {
      assert.equal(
        shouldAttachOrganizationHeader('/platform/admin/organizations/org-1/subscriptions'),
        false
      );
      assert.equal(
        shouldAttachOrganizationHeader('/platform/admin/organizations/org-1/subscription/assign-plan'),
        false
      );
      assert.equal(shouldAttachOrganizationHeader('/platform/admin/plans?isActive=true'), false);

      const hooksSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/hooks/usePlatformAdmin.ts'),
        'utf8'
      );
      assert.equal(hooksSrc.includes('onMutate'), false);
      assert.equal(hooksSrc.includes('setQueryData'), false);
      assert.equal(hooksSrc.includes('invalidateQueries()'), false);

      const routesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/routes.tsx'),
        'utf8'
      );
      assert.ok(routesSrc.includes('<PlatformAdminOrganizationDetailPage />'));
      assert.ok(routesSrc.includes('<PlatformAdminPlansPage />'));
      assert.ok(routesSrc.includes('<PlatformAdminAuditLogsPage />'));
      const guardCount = (routesSrc.match(/<PlatformOwnerRouteGuard>/g) || []).length;
      assert.equal(guardCount, 5);

      const detailPageSrc = fs.readFileSync(
        path.resolve(
          __dirname,
          '../../client/src/features/platform/pages/PlatformAdminOrganizationDetailPage.tsx'
        ),
        'utf8'
      );
      assert.ok(detailPageSrc.includes('Suspend Organization'));
      assert.ok(detailPageSrc.includes('Suspend Subscription'));
    });
  });
});
