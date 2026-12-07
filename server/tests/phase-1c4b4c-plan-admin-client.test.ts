import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import {
  arePlanLimitsEqual,
  buildCreatePlanPayload,
  buildUpdatePlanPayload,
  CANONICAL_ENTITLEMENT_CATALOG,
  formatPlanLimitsJson,
  getPlanEditability,
  getPlanMutationInvalidationKeys,
  parseNonNegativeIntegerCents,
  parsePlanLimitsJson,
  parseTrialDaysInput,
  SUPPORTED_DB_CURRENCIES,
  validateEntitlementPairs,
  validatePlanCode,
  validatePlanName,
} from '../../client/src/features/platform/utils/planAdminHelpers';
import {
  normalizePlansQuery,
  platformAdminKeys,
} from '../../client/src/features/platform/utils/platformAdminKeys';
import {
  buildPlansQueryParams,
  buildReasonActionPayload,
} from '../../client/src/features/platform/utils/subscriptionLifecycleHelpers';
import { extractApiError } from '../../client/src/utils/apiError';
import { MAX_REASON_LENGTH, validateReasonInput } from '../../client/src/utils/reasonValidation';
import { shouldAttachOrganizationHeader } from '../../client/src/app/api/organizationHeaderPolicy';
import type {
  AdminPlanDto,
  AdminPlanListResult,
  CreateAdminPlanInput,
  ListAdminPlansQuery,
  TogglePlanStatusInput,
  UpdateAdminPlanInput,
} from '../../client/src/features/platform/types/platformAdmin.types';

interface RecordedApiCall {
  method: 'GET' | 'POST' | 'PATCH';
  url: string;
  body?: unknown;
  params?: Record<string, unknown>;
}

function loadPlatformAdminPlanApiWithMockClient(handlers: {
  get?: (url: string, config?: { params?: Record<string, unknown> }) => Promise<unknown>;
  post?: (url: string, body?: unknown) => Promise<unknown>;
  patch?: (url: string, body?: unknown) => Promise<unknown>;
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
      return { apiClient: handlers };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require(apiModulePath) as {
      platformAdminApi: {
        listPlans: (query?: ListAdminPlansQuery) => Promise<AdminPlanListResult>;
        getPlanById: (planId: string) => Promise<AdminPlanDto>;
        createPlan: (input: CreateAdminPlanInput) => Promise<AdminPlanDto>;
        updatePlan: (input: UpdateAdminPlanInput) => Promise<AdminPlanDto>;
        activatePlan: (input: TogglePlanStatusInput) => Promise<AdminPlanDto>;
        deactivatePlan: (input: TogglePlanStatusInput) => Promise<AdminPlanDto>;
      };
    };
    return loaded.platformAdminApi;
  } finally {
    modAny._load = originalLoad;
    delete require.cache[apiModulePath];
  }
}

function makePlan(overrides: Partial<AdminPlanDto> = {}): AdminPlanDto {
  return {
    id: 'plan-commercial-1',
    code: 'GROWTH_PRO',
    name: 'Growth Pro',
    description: 'Standard commercial growth tier',
    currency: 'USD',
    priceMonthlyCents: 4900,
    priceYearlyCents: 49000,
    trialDays: 14,
    defaultEntitlements: [
      { productKey: 'ERP', moduleKey: 'sales' },
      { productKey: 'ERP', moduleKey: 'inventory' },
    ],
    limits: { maxUsers: 25, storageGb: 100 },
    isActive: true,
    isDefaultTrial: false,
    isPublic: true,
    isSystemPlan: false,
    activeSubscriberCount: 0,
    totalSubscriberCount: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeFreeTrialPlan(overrides: Partial<AdminPlanDto> = {}): AdminPlanDto {
  return makePlan({
    id: 'plan-system-free-trial',
    code: 'FREE_TRIAL',
    name: 'Free Trial',
    description: 'Default 14-day evaluation plan',
    currency: 'USD',
    priceMonthlyCents: 0,
    priceYearlyCents: 0,
    trialDays: 14,
    defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
    limits: { maxUsers: 5 },
    isActive: true,
    isDefaultTrial: true,
    isPublic: true,
    isSystemPlan: true,
    activeSubscriberCount: 12,
    totalSubscriberCount: 25,
    ...overrides,
  });
}

function makeLegacyActivePlan(overrides: Partial<AdminPlanDto> = {}): AdminPlanDto {
  return makePlan({
    id: 'plan-system-legacy-active',
    code: 'LEGACY_ACTIVE',
    name: 'Legacy Active',
    description: 'Grandfathered active tenants',
    currency: 'INR',
    priceMonthlyCents: 0,
    priceYearlyCents: 0,
    trialDays: 0,
    defaultEntitlements: [
      { productKey: 'ERP', moduleKey: 'sales' },
      { productKey: 'ERP', moduleKey: 'crm' },
      { productKey: 'ERP', moduleKey: 'purchase' },
      { productKey: 'ERP', moduleKey: 'inventory' },
      { productKey: 'ERP', moduleKey: 'hr' },
    ],
    limits: {},
    isActive: true,
    isDefaultTrial: false,
    isPublic: false,
    isSystemPlan: true,
    activeSubscriberCount: 4,
    totalSubscriberCount: 4,
    ...overrides,
  });
}

describe('Phase 1C.4b.4c — Subscription Plan Administration Client Tests', () => {
  describe('1. Plan list query param serialization and normalization', () => {
    it('Normalizes query filters cleanly and converts booleans to string params for /platform/admin/plans', () => {
      assert.deepEqual(normalizePlansQuery({}), {
        page: 1,
        limit: 50,
        isActive: 'all',
        isPublic: 'all',
        search: '',
      });

      assert.deepEqual(
        normalizePlansQuery({
          page: 2,
          limit: 20,
          isActive: false,
          isPublic: true,
          search: '  enterprise  ',
        }),
        {
          page: 2,
          limit: 20,
          isActive: 'false',
          isPublic: 'true',
          search: 'enterprise',
        }
      );

      assert.deepEqual(
        buildPlansQueryParams({
          page: 3,
          limit: 20,
          isActive: true,
          isPublic: false,
          search: '  starter ',
        }),
        {
          page: 3,
          limit: 20,
          isActive: 'true',
          isPublic: 'false',
          search: 'starter',
        }
      );

      assert.deepEqual(buildPlansQueryParams({ search: '   ' }), {
        page: 1,
        limit: 50,
      });
    });
  });

  describe('2. Create plan form validation', () => {
    it('Validates plan code, name, non-negative integer cents, trialDays, entitlements, limits JSON, and mandatory reason', () => {
      assert.deepEqual(validatePlanCode(' pro_plus '), { ok: true, value: 'PRO_PLUS' });
      assert.equal(validatePlanCode('123bad').ok, false);
      assert.equal(validatePlanCode('a').ok, false);

      assert.equal(validatePlanName('A').ok, false);
      assert.deepEqual(validatePlanName('  Enterprise  '), { ok: true, value: 'Enterprise' });

      assert.deepEqual(parseNonNegativeIntegerCents('9900', 'Monthly price'), {
        ok: true,
        value: 9900,
      });
      assert.equal(parseNonNegativeIntegerCents('12.5', 'Monthly price').ok, false);
      assert.equal(parseNonNegativeIntegerCents(-1, 'Monthly price').ok, false);

      assert.deepEqual(parseTrialDaysInput('30'), { ok: true, value: 30 });
      assert.equal(parseTrialDaysInput(366).ok, false);

      const badCreate = buildCreatePlanPayload({
        code: '1bad',
        name: 'X',
        description: '',
        currency: 'XYZ',
        priceMonthlyCents: '-10',
        priceYearlyCents: '10.5',
        trialDays: '400',
        defaultEntitlements: [],
        limitsJson: '[1,2]',
        isPublic: true,
        reason: '   ',
      });

      assert.equal(badCreate.ok, false);
      if (!badCreate.ok) {
        assert.ok(badCreate.fieldErrors.code);
        assert.ok(badCreate.fieldErrors.name);
        assert.ok(badCreate.fieldErrors.currency);
        assert.ok(badCreate.fieldErrors.priceMonthlyCents);
        assert.ok(badCreate.fieldErrors.priceYearlyCents);
        assert.ok(badCreate.fieldErrors.trialDays);
        assert.ok(badCreate.fieldErrors.defaultEntitlements);
        assert.ok(badCreate.fieldErrors.limits);
        assert.ok(badCreate.fieldErrors.reason);
      }

      const validCreate = buildCreatePlanPayload({
        code: ' scale_tier ',
        name: ' Scale Tier ',
        description: '  Multi-warehouse plan ',
        currency: 'INR',
        priceMonthlyCents: '199900',
        priceYearlyCents: '1999000',
        trialDays: '14',
        defaultEntitlements: [
          { productKey: 'ERP', moduleKey: 'sales' },
          { productKey: 'ERP', moduleKey: 'inventory' },
        ],
        limitsJson: '{"maxUsers": 50, "customDomain": true}',
        isPublic: true,
        reason: '  Launch new Scale pricing tier  ',
      });

      assert.equal(validCreate.ok, true);
      if (validCreate.ok) {
        assert.deepEqual(validCreate.data, {
          code: 'SCALE_TIER',
          name: 'Scale Tier',
          description: 'Multi-warehouse plan',
          currency: 'INR',
          priceMonthlyCents: 199900,
          priceYearlyCents: 1999000,
          trialDays: 14,
          defaultEntitlements: [
            { productKey: 'ERP', moduleKey: 'sales' },
            { productKey: 'ERP', moduleKey: 'inventory' },
          ],
          limits: { maxUsers: 50, customDomain: true },
          isPublic: true,
          reason: 'Launch new Scale pricing tier',
        });
      }
    });
  });

  describe('3. Update plan diff payload construction', () => {
    it('Sends only modified fields alongside trimmed reason and rejects no-op updates', () => {
      const original = makePlan();

      const noOp = buildUpdatePlanPayload(original, {
        code: original.code,
        name: original.name,
        description: original.description || '',
        currency: original.currency,
        priceMonthlyCents: String(original.priceMonthlyCents),
        priceYearlyCents: String(original.priceYearlyCents),
        trialDays: String(original.trialDays),
        defaultEntitlements: [...original.defaultEntitlements],
        limitsJson: formatPlanLimitsJson(original.limits),
        isPublic: original.isPublic,
        reason: 'Nothing changed',
      });
      assert.equal(noOp.ok, false);

      const partialUpdate = buildUpdatePlanPayload(original, {
        code: original.code,
        name: 'Growth Pro Plus',
        description: original.description || '',
        currency: original.currency,
        priceMonthlyCents: String(original.priceMonthlyCents),
        priceYearlyCents: String(original.priceYearlyCents),
        trialDays: '30',
        defaultEntitlements: [...original.defaultEntitlements].reverse(), // Same set, reversed order -> NOT changed
        limitsJson: JSON.stringify({ storageGb: 100, maxUsers: 25 }), // Same entries, different key order -> NOT changed
        isPublic: original.isPublic,
        reason: '  Extend evaluation trial days and rename tier  ',
      });

      assert.equal(partialUpdate.ok, true);
      if (partialUpdate.ok) {
        assert.deepEqual(partialUpdate.data, {
          name: 'Growth Pro Plus',
          trialDays: 30,
          reason: 'Extend evaluation trial days and rename tier',
        });
      }
    });
  });

  describe('4. Immutable field omission on plan updates', () => {
    it('Never includes code, isDefaultTrial, or isActive in PATCH update payloads even if draft differs', () => {
      const original = makePlan();
      const result = buildUpdatePlanPayload(original, {
        code: 'COMPLETELY_DIFFERENT_CODE',
        name: 'Updated Commercial Name',
        description: original.description || '',
        currency: original.currency,
        priceMonthlyCents: String(original.priceMonthlyCents),
        priceYearlyCents: String(original.priceYearlyCents),
        trialDays: String(original.trialDays),
        defaultEntitlements: original.defaultEntitlements,
        limitsJson: formatPlanLimitsJson(original.limits),
        isPublic: original.isPublic,
        reason: 'Verify immutable fields are stripped',
      });

      assert.equal(result.ok, true);
      if (result.ok) {
        assert.equal('code' in result.data, false);
        assert.equal('isDefaultTrial' in result.data, false);
        assert.equal('isActive' in result.data, false);
        assert.deepEqual(Object.keys(result.data).sort(), ['name', 'reason']);
      }
    });
  });

  describe('5. System plan field restrictions', () => {
    it('Locks structural fields on FREE_TRIAL and LEGACY_ACTIVE and blocks making LEGACY_ACTIVE public', () => {
      const freeTrial = makeFreeTrialPlan();
      const freeEditability = getPlanEditability(freeTrial);
      assert.equal(freeEditability.isSystemPlan, true);
      assert.equal(freeEditability.isCurrencyLocked, true);
      assert.equal(freeEditability.isMonthlyPriceLocked, true);
      assert.equal(freeEditability.isYearlyPriceLocked, true);
      assert.equal(freeEditability.isTrialDaysLocked, true);
      assert.equal(freeEditability.isEntitlementsLocked, true);
      assert.equal(freeEditability.isPublicLocked, false);
      assert.equal(freeEditability.canDeactivate, false);
      assert.ok(freeEditability.deactivateDisabledReason);

      const freeTrialUpdate = buildUpdatePlanPayload(freeTrial, {
        name: 'Free Trial 2026',
        description: 'Updated system trial summary',
        currency: 'EUR', // Locked -> must be ignored in diff
        priceMonthlyCents: '999', // Locked -> must be ignored
        priceYearlyCents: '9999', // Locked -> must be ignored
        trialDays: '30', // Locked -> must be ignored
        defaultEntitlements: [{ productKey: 'WEBSITE', moduleKey: 'website' }], // Locked -> ignored
        limitsJson: '{"maxUsers": 10}',
        isPublic: false, // Allowed on FREE_TRIAL
        reason: 'Adjust Free Trial copy and user cap',
      });

      assert.equal(freeTrialUpdate.ok, true);
      if (freeTrialUpdate.ok) {
        assert.deepEqual(freeTrialUpdate.data, {
          name: 'Free Trial 2026',
          description: 'Updated system trial summary',
          limits: { maxUsers: 10 },
          isPublic: false,
          reason: 'Adjust Free Trial copy and user cap',
        });
      }

      const legacy = makeLegacyActivePlan();
      const legacyEditability = getPlanEditability(legacy);
      assert.equal(legacyEditability.isPublicLocked, true);
      assert.equal(legacyEditability.canDeactivate, false);

      const legacyPublicAttempt = buildUpdatePlanPayload(legacy, {
        name: legacy.name,
        description: legacy.description || '',
        currency: legacy.currency,
        priceMonthlyCents: '0',
        priceYearlyCents: '0',
        trialDays: '0',
        defaultEntitlements: legacy.defaultEntitlements,
        limitsJson: '{}',
        isPublic: true,
        reason: 'Attempt invalid public flag on LEGACY_ACTIVE',
      });
      assert.equal(legacyPublicAttempt.ok, false);
      if (!legacyPublicAttempt.ok) {
        assert.ok(legacyPublicAttempt.fieldErrors.isPublic);
      }
    });
  });

  describe('6. Commercial plan currency lock when active subscribers exist', () => {
    it('Locks currency editing when activeSubscriberCount > 0 and unlocks when 0', () => {
      const zeroSubs = makePlan({ activeSubscriberCount: 0, totalSubscriberCount: 5 });
      const zeroEditability = getPlanEditability(zeroSubs);
      assert.equal(zeroEditability.isCurrencyLocked, false);
      assert.equal(zeroEditability.currencyLockReason, null);
      assert.equal(zeroEditability.canDeactivate, true);

      const currencyChangeAllowed = buildUpdatePlanPayload(zeroSubs, {
        name: zeroSubs.name,
        description: zeroSubs.description || '',
        currency: 'EUR',
        priceMonthlyCents: String(zeroSubs.priceMonthlyCents),
        priceYearlyCents: String(zeroSubs.priceYearlyCents),
        trialDays: String(zeroSubs.trialDays),
        defaultEntitlements: zeroSubs.defaultEntitlements,
        limitsJson: formatPlanLimitsJson(zeroSubs.limits),
        isPublic: zeroSubs.isPublic,
        reason: 'Reprice commercial plan in EUR before new subscriptions',
      });
      assert.equal(currencyChangeAllowed.ok, true);
      if (currencyChangeAllowed.ok) {
        assert.equal(currencyChangeAllowed.data.currency, 'EUR');
      }

      const hasActiveSubs = makePlan({ activeSubscriberCount: 2, totalSubscriberCount: 5 });
      const activeEditability = getPlanEditability(hasActiveSubs);
      assert.equal(activeEditability.isCurrencyLocked, true);
      assert.ok(activeEditability.currencyLockReason?.includes('2 current active'));

      const currencyChangeBlocked = buildUpdatePlanPayload(hasActiveSubs, {
        name: 'Updated Name Only',
        description: hasActiveSubs.description || '',
        currency: 'EUR',
        priceMonthlyCents: String(hasActiveSubs.priceMonthlyCents),
        priceYearlyCents: String(hasActiveSubs.priceYearlyCents),
        trialDays: String(hasActiveSubs.trialDays),
        defaultEntitlements: hasActiveSubs.defaultEntitlements,
        limitsJson: formatPlanLimitsJson(hasActiveSubs.limits),
        isPublic: hasActiveSubs.isPublic,
        reason: 'Update commercial plan label safely',
      });
      assert.equal(currencyChangeBlocked.ok, true);
      if (currencyChangeBlocked.ok) {
        assert.equal('currency' in currencyChangeBlocked.data, false);
      }
    });
  });

  describe('7. Entitlement validation against canonical catalog', () => {
    it('Requires at least 1 canonical unique entitlement pair matching server catalog', () => {
      assert.equal(CANONICAL_ENTITLEMENT_CATALOG.length, 7);
      assert.deepEqual(SUPPORTED_DB_CURRENCIES, [
        'USD',
        'INR',
        'EUR',
        'GBP',
        'AED',
        'SGD',
        'AUD',
        'CAD',
      ]);

      assert.equal(validateEntitlementPairs([]).ok, false);
      assert.equal(
        validateEntitlementPairs([{ productKey: 'ERP', moduleKey: 'unknown_mod' }]).ok,
        false
      );
      assert.equal(
        validateEntitlementPairs([
          { productKey: 'ERP', moduleKey: 'sales' },
          { productKey: 'ERP', moduleKey: 'sales' },
        ]).ok,
        false
      );
      assert.equal(
        validateEntitlementPairs([...CANONICAL_ENTITLEMENT_CATALOG]).ok,
        true
      );
    });
  });

  describe('8. Limits JSON validation', () => {
    it('Accepts valid JSON objects within limits and rejects malformed, array, negative, over-key, or nested limits', () => {
      assert.deepEqual(parsePlanLimitsJson(''), { ok: true, value: {} });
      assert.deepEqual(
        parsePlanLimitsJson('{"maxUsers": 100, "tierLabel": "Gold", "sso": true, "cap": null}'),
        {
          ok: true,
          value: { maxUsers: 100, tierLabel: 'Gold', sso: true, cap: null },
        }
      );

      assert.equal(arePlanLimitsEqual({ a: 1, b: true }, { b: true, a: 1 }), true);
      assert.equal(arePlanLimitsEqual({ a: 1 }, { a: 2 }), false);

      assert.equal(parsePlanLimitsJson('{bad json').ok, false);
      assert.equal(parsePlanLimitsJson('[]').ok, false);
      assert.equal(parsePlanLimitsJson('"hello"').ok, false);
      assert.equal(parsePlanLimitsJson('{"maxUsers": -5}').ok, false);
      assert.equal(parsePlanLimitsJson('{"nested": {"x": 1}}').ok, false);
      assert.equal(parsePlanLimitsJson(`{"text": "${'x'.repeat(121)}"}`).ok, false);
      assert.equal(parsePlanLimitsJson('{"   ": 1}').ok, false);

      const tooManyEntries = Object.fromEntries(
        Array.from({ length: 51 }, (_, idx) => [`limit_${idx}`, idx])
      );
      assert.equal(parsePlanLimitsJson(JSON.stringify(tooManyEntries)).ok, false);
    });
  });

  describe('9. Error extraction and backend runtime currency / conflict mapping', () => {
    it('Maps 422 unsupported_runtime_currency and 409 conflicts into fieldErrors and structured details', () => {
      const currencyErr = extractApiError({
        response: {
          status: 422,
          data: {
            message: 'Validation failed',
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed',
              details: [
                {
                  field: 'currency',
                  code: 'unsupported_runtime_currency',
                  message:
                    'Currency "EUR" is not enabled in configured SUBSCRIPTION_SUPPORTED_CURRENCIES (USD, INR)',
                },
              ],
            },
          },
        },
      });

      assert.equal(currencyErr.statusCode, 422);
      assert.equal(currencyErr.code, 'VALIDATION_ERROR');
      assert.equal(
        currencyErr.fieldErrors.currency,
        'Currency "EUR" is not enabled in configured SUBSCRIPTION_SUPPORTED_CURRENCIES (USD, INR)'
      );
      assert.equal(currencyErr.details[0]?.code, 'unsupported_runtime_currency');

      const conflictErr = extractApiError({
        response: {
          status: 409,
          data: {
            message: 'Cannot change currency of a plan with active or trialing subscribers',
          },
        },
      });
      assert.equal(conflictErr.statusCode, 409);
      assert.equal(
        conflictErr.message,
        'Cannot change currency of a plan with active or trialing subscribers'
      );

      const modalSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/components/admin/PlanFormModal.tsx'),
        'utf8'
      );
      assert.ok(modalSrc.includes('mergedFieldErrors.currency'));
      assert.ok(modalSrc.includes('FeedbackAlert'));
      assert.ok(modalSrc.includes('extractApiError'));
    });
  });

  describe('10. Activate and Deactivate reason validation & system plan guard', () => {
    it('Requires 1..500 trimmed reason for activate/deactivate and blocks deactivating system plans in UI', () => {
      assert.equal(validateReasonInput('').valid, false);
      assert.equal(validateReasonInput('   ').valid, false);
      assert.equal(validateReasonInput('x'.repeat(MAX_REASON_LENGTH + 1)).valid, false);
      assert.deepEqual(buildReasonActionPayload('  Retire legacy commercial tier  '), {
        reason: 'Retire legacy commercial tier',
      });

      const plansPageSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/pages/PlatformAdminPlansPage.tsx'),
        'utf8'
      );
      assert.ok(plansPageSrc.includes('ReasonConfirmModal'));
      assert.ok(plansPageSrc.includes('editability.canDeactivate'));
      assert.ok(plansPageSrc.includes('editability.deactivateDisabledReason'));
      assert.ok(plansPageSrc.includes('activateMutation.reset()'));
      assert.ok(plansPageSrc.includes('deactivateMutation.reset()'));
      assert.ok(plansPageSrc.includes('if (isStatusMutating) return;'));
    });
  });

  describe('11. React Query cache key isolation and invalidation matrix', () => {
    it('Isolates planDetail outside plansRoot and invalidates strictly plan catalog, planDetail, and auditLogsRoot with no optimistic writes', () => {
      const plansRoot = platformAdminKeys.plansRoot();
      const detailKey = platformAdminKeys.planDetail('plan-1');

      assert.notDeepEqual(detailKey.slice(0, plansRoot.length), plansRoot);

      assert.deepEqual(getPlanMutationInvalidationKeys('createPlan'), [
        platformAdminKeys.plansRoot(),
        platformAdminKeys.auditLogsRoot(),
      ]);

      for (const mutation of ['updatePlan', 'activatePlan', 'deactivatePlan'] as const) {
        const keys = getPlanMutationInvalidationKeys(mutation, 'plan-1');
        assert.deepEqual(keys, [
          platformAdminKeys.plansRoot(),
          platformAdminKeys.planDetail('plan-1'),
          platformAdminKeys.auditLogsRoot(),
        ]);
        const serialized = JSON.stringify(keys);
        assert.equal(serialized.includes('overview'), false);
        assert.equal(serialized.includes('organizations'), false);
      }

      const hooksSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/hooks/usePlatformAdmin.ts'),
        'utf8'
      );
      assert.equal(hooksSrc.includes('onMutate'), false);
      assert.equal(hooksSrc.includes('setQueryData'), false);
    });
  });

  describe('12. Route guard and Platform Owner visibility gating', () => {
    it('Wires PlatformAdminPlansPage behind PlatformOwnerRouteGuard, preserves audit-logs placeholder, and keeps Sidebar gated', () => {
      const routesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/routes.tsx'),
        'utf8'
      );
      const sidebarSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/components/layout/Sidebar.tsx'),
        'utf8'
      );

      assert.ok(routesSrc.includes("path: 'platform/admin/plans'"));
      assert.ok(routesSrc.includes('<PlatformAdminPlansPage />'));
      assert.ok(routesSrc.includes("path: 'platform/admin/audit-logs'"));
      assert.ok(routesSrc.includes('<PlatformAdminAuditLogsPage />'));

      const guardCount = (routesSrc.match(/<PlatformOwnerRouteGuard>/g) || []).length;
      assert.equal(guardCount, 5);

      assert.ok(
        sidebarSrc.indexOf('ROUTES.PLATFORM_ADMIN_PLANS') >
          sidebarSrc.indexOf('{isPlatformOwner && (')
      );
    });
  });

  describe('13. Organization context header exclusion for /platform/admin/plans endpoints', () => {
    it('Excludes x-organization-id header across all /platform/admin/plans routes', () => {
      const planUrls: Array<[string, string | undefined]> = [
        ['/platform/admin/plans', undefined],
        ['/platform/admin/plans?page=1&limit=20&isActive=true', undefined],
        ['/platform/admin/plans/plan-123', undefined],
        ['/platform/admin/plans/plan-123/activate', 'http://localhost:5000/api/v1'],
        ['/platform/admin/plans/plan-123/deactivate', 'http://localhost:5000/api/v1'],
        ['https://api.tarunaerp.com/api/v1/platform/admin/plans', undefined],
      ];

      for (const [url, baseURL] of planUrls) {
        assert.equal(
          shouldAttachOrganizationHeader(url, baseURL),
          false,
          `Expected shouldAttachOrganizationHeader(${url}, ${String(baseURL)}) to be false`
        );
      }

      assert.equal(shouldAttachOrganizationHeader('/sales/invoices'), true);
    });
  });

  describe('14. Runtime execution of all six plan API methods with mocked transport', () => {
    it('listPlans sends GET /platform/admin/plans with query params, preserves pagination meta, and propagates errors', async () => {
      const samplePlan = makePlan();
      const calls: RecordedApiCall[] = [];

      const api = loadPlatformAdminPlanApiWithMockClient({
        get: async (url, config) => {
          calls.push({ method: 'GET', url, params: config?.params });
          return {
            data: {
              success: true,
              statusCode: 200,
              data: [samplePlan],
              meta: { page: 2, limit: 20, total: 35, totalPages: 2 },
            },
          };
        },
      });

      const result = await api.listPlans({
        page: 2,
        limit: 20,
        isActive: true,
        isPublic: false,
        search: '  growth  ',
      });

      assert.equal(calls.length, 1);
      assert.equal(calls[0].method, 'GET');
      assert.equal(calls[0].url, '/platform/admin/plans');
      assert.deepEqual(calls[0].params, {
        page: 2,
        limit: 20,
        isActive: 'true',
        isPublic: 'false',
        search: 'growth',
      });
      assert.equal(result.items.length, 1);
      assert.equal(result.items[0].id, samplePlan.id);
      assert.deepEqual(result.meta, { page: 2, limit: 20, total: 35, totalPages: 2 });

      const backendError = { response: { status: 403, data: { message: 'Forbidden' } } };
      const errApi = loadPlatformAdminPlanApiWithMockClient({
        get: async () => {
          throw backendError;
        },
      });
      await assert.rejects(() => errApi.listPlans(), (err) => err === backendError);
    });

    it('getPlanById sends GET /platform/admin/plans/:planId, unwraps plan DTO, and propagates errors', async () => {
      const plan = makePlan({ id: 'plan-uuid-get' });
      const calls: RecordedApiCall[] = [];

      const api = loadPlatformAdminPlanApiWithMockClient({
        get: async (url, config) => {
          calls.push({ method: 'GET', url, params: config?.params });
          return { data: { success: true, statusCode: 200, data: plan } };
        },
      });

      const result = await api.getPlanById('plan-uuid-get');
      assert.equal(calls.length, 1);
      assert.equal(calls[0].method, 'GET');
      assert.equal(calls[0].url, '/platform/admin/plans/plan-uuid-get');
      assert.equal(result.id, 'plan-uuid-get');
      assert.equal(result.code, plan.code);

      const notFoundError = {
        response: { status: 404, data: { message: 'Subscription plan not found' } },
      };
      const errApi = loadPlatformAdminPlanApiWithMockClient({
        get: async () => {
          throw notFoundError;
        },
      });
      await assert.rejects(
        () => errApi.getPlanById('missing-plan'),
        (err) => err === notFoundError
      );
    });

    it('createPlan sends POST /platform/admin/plans with body, unwraps created plan, and propagates backend errors', async () => {
      const payload: CreateAdminPlanInput = {
        code: 'SCALE_TIER',
        name: 'Scale Tier',
        description: 'Multi-entity scale plan',
        currency: 'USD',
        priceMonthlyCents: 9900,
        priceYearlyCents: 99000,
        trialDays: 14,
        defaultEntitlements: [{ productKey: 'ERP', moduleKey: 'sales' }],
        limits: { maxUsers: 50 },
        isPublic: true,
        reason: 'Launch commercial Scale plan',
      };
      const createdPlan = makePlan({ id: 'plan-uuid-new', ...payload });
      const calls: RecordedApiCall[] = [];

      const api = loadPlatformAdminPlanApiWithMockClient({
        post: async (url, body) => {
          calls.push({ method: 'POST', url, body });
          return { data: { success: true, statusCode: 201, data: createdPlan } };
        },
      });

      const result = await api.createPlan(payload);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].method, 'POST');
      assert.equal(calls[0].url, '/platform/admin/plans');
      assert.deepEqual(calls[0].body, payload);
      assert.equal(result.id, 'plan-uuid-new');

      const currencyError = {
        response: {
          status: 422,
          data: {
            message: 'Validation failed',
            error: {
              code: 'VALIDATION_ERROR',
              details: [
                {
                  field: 'currency',
                  code: 'unsupported_runtime_currency',
                  message: 'Currency not enabled',
                },
              ],
            },
          },
        },
      };
      const errApi = loadPlatformAdminPlanApiWithMockClient({
        post: async () => {
          throw currencyError;
        },
      });
      await assert.rejects(() => errApi.createPlan(payload), (err) => err === currencyError);
    });

    it('updatePlan sends PATCH /platform/admin/plans/:planId with diff body, unwraps updated plan, and propagates errors', async () => {
      const updateInput: UpdateAdminPlanInput = {
        planId: 'plan-uuid-patch',
        payload: {
          name: 'Growth Revised',
          priceMonthlyCents: 5900,
          reason: 'Quarterly pricing adjustment',
        },
      };
      const updatedPlan = makePlan({
        id: 'plan-uuid-patch',
        name: 'Growth Revised',
        priceMonthlyCents: 5900,
      });
      const calls: RecordedApiCall[] = [];

      const api = loadPlatformAdminPlanApiWithMockClient({
        patch: async (url, body) => {
          calls.push({ method: 'PATCH', url, body });
          return { data: { success: true, statusCode: 200, data: updatedPlan } };
        },
      });

      const result = await api.updatePlan(updateInput);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].method, 'PATCH');
      assert.equal(calls[0].url, '/platform/admin/plans/plan-uuid-patch');
      assert.deepEqual(calls[0].body, updateInput.payload);
      assert.equal(result.name, 'Growth Revised');

      const conflictError = {
        response: { status: 409, data: { message: 'Cannot change currency with active subscribers' } },
      };
      const errApi = loadPlatformAdminPlanApiWithMockClient({
        patch: async () => {
          throw conflictError;
        },
      });
      await assert.rejects(() => errApi.updatePlan(updateInput), (err) => err === conflictError);
    });

    it('activatePlan sends POST /platform/admin/plans/:planId/activate with trimmed reason and propagates errors', async () => {
      const activatedPlan = makePlan({ id: 'plan-uuid-act', isActive: true });
      const calls: RecordedApiCall[] = [];

      const api = loadPlatformAdminPlanApiWithMockClient({
        post: async (url, body) => {
          calls.push({ method: 'POST', url, body });
          return { data: { success: true, statusCode: 200, data: activatedPlan } };
        },
      });

      const result = await api.activatePlan({
        planId: 'plan-uuid-act',
        reason: '  Re-enable tier for enterprise deals  ',
      });

      assert.equal(calls.length, 1);
      assert.equal(calls[0].method, 'POST');
      assert.equal(calls[0].url, '/platform/admin/plans/plan-uuid-act/activate');
      assert.deepEqual(calls[0].body, { reason: 'Re-enable tier for enterprise deals' });
      assert.equal(result.isActive, true);

      const err = { response: { status: 409, data: { message: 'Plan is already active' } } };
      const errApi = loadPlatformAdminPlanApiWithMockClient({
        post: async () => {
          throw err;
        },
      });
      await assert.rejects(
        () => errApi.activatePlan({ planId: 'plan-uuid-act', reason: 'Retry activation' }),
        (thrown) => thrown === err
      );
    });

    it('deactivatePlan sends POST /platform/admin/plans/:planId/deactivate with trimmed reason and propagates errors', async () => {
      const deactivatedPlan = makePlan({ id: 'plan-uuid-deact', isActive: false });
      const calls: RecordedApiCall[] = [];

      const api = loadPlatformAdminPlanApiWithMockClient({
        post: async (url, body) => {
          calls.push({ method: 'POST', url, body });
          return { data: { success: true, statusCode: 200, data: deactivatedPlan } };
        },
      });

      const result = await api.deactivatePlan({
        planId: 'plan-uuid-deact',
        reason: '  Sunsetting legacy commercial tier  ',
      });

      assert.equal(calls.length, 1);
      assert.equal(calls[0].method, 'POST');
      assert.equal(calls[0].url, '/platform/admin/plans/plan-uuid-deact/deactivate');
      assert.deepEqual(calls[0].body, { reason: 'Sunsetting legacy commercial tier' });
      assert.equal(result.isActive, false);

      const sysErr = {
        response: { status: 409, data: { message: 'System plan "FREE_TRIAL" cannot be deactivated' } },
      };
      const errApi = loadPlatformAdminPlanApiWithMockClient({
        post: async () => {
          throw sysErr;
        },
      });
      await assert.rejects(
        () => errApi.deactivatePlan({ planId: 'plan-uuid-sys', reason: 'Invalid deactivate' }),
        (thrown) => thrown === sysErr
      );
    });
  });
});
