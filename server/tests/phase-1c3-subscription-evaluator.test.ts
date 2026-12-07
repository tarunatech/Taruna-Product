import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { eq, and, inArray } from 'drizzle-orm';
import { db } from '../src/database/db';
import {
  organizations,
  subscriptionPlans,
  organizationSubscriptions,
  organizationEntitlements,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../src/database/schema';
import {
  evaluateOrganizationSubscription,
} from '../src/platform/subscriptions/subscriptionEvaluator.service';
import { StandardErrorCode } from '../src/platform/contracts/api/api.types';

describe('Phase 1C.3 — Read-Only Subscription Evaluator Tests', () => {
  const createdOrgIds: string[] = [];
  const createdPlanCodes: string[] = [];
  let freeTrialPlanId = '';
  let freeTrialPlanName = '';
  let legacyPlanId = '';
  let legacyPlanName = '';
  let commercialPlanId = '';

  const baseTrialEntitlements = [
    { productKey: 'ERP' as const, moduleKey: 'sales' as const },
    { productKey: 'ERP' as const, moduleKey: 'crm' as const },
  ];

  async function createSyntheticOrg(slugPrefix: string, status: 'ACTIVE' | 'SUSPENDED' = 'ACTIVE') {
    const unique = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const [org] = await db
      .insert(organizations)
      .values({
        name: `P1C3 Eval ${slugPrefix} ${unique}`,
        slug: `p1c3-eval-${slugPrefix}-${unique}`,
        currency: 'USD',
        timezone: 'UTC',
        status,
      })
      .returning();
    createdOrgIds.push(org.id);
    return org;
  }

  async function insertFullEntitlements(
    orgId: string,
    enabledKeys: Set<string>,
    source: 'TRIAL' | 'PLAN'
  ) {
    await db.insert(organizationEntitlements).values(
      SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
        organizationId: orgId,
        productKey: pair.productKey,
        moduleKey: pair.moduleKey,
        isEnabled: enabledKeys.has(`${pair.productKey}:${pair.moduleKey}`),
        source,
      }))
    );
  }

  before(async () => {
    const [trialPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'));
    assert.ok(trialPlan);
    freeTrialPlanId = trialPlan.id;
    freeTrialPlanName = trialPlan.name;

    const [legacyPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'));
    assert.ok(legacyPlan);
    legacyPlanId = legacyPlan.id;
    legacyPlanName = legacyPlan.name;

    const commercialCode = `P1C3_TEST_COMMERCIAL_${Date.now()}`;
    createdPlanCodes.push(commercialCode);
    const [commPlan] = await db
      .insert(subscriptionPlans)
      .values({
        code: commercialCode,
        name: 'Test Monthly Plan',
        currency: 'USD',
        priceMonthlyCents: 4900,
        priceYearlyCents: 49000,
        trialDays: 0,
        defaultEntitlements: baseTrialEntitlements,
        isActive: true,
        isDefaultTrial: false,
        isPublic: false,
      })
      .returning();
    commercialPlanId = commPlan.id;
  });

  after(async () => {
    if (createdOrgIds.length > 0) {
      await db
        .delete(organizationEntitlements)
        .where(inArray(organizationEntitlements.organizationId, createdOrgIds));
      await db
        .delete(organizationSubscriptions)
        .where(inArray(organizationSubscriptions.organizationId, createdOrgIds));
      await db.delete(organizations).where(inArray(organizations.id, createdOrgIds));
    }

    if (createdPlanCodes.length > 0) {
      await db
        .delete(subscriptionPlans)
        .where(inArray(subscriptionPlans.code, createdPlanCodes));
    }
  });

  it('TRIALING: allows -1ms before expiry, denies at exact expiry and +1ms without mutating stored status', async () => {
    const org = await createSyntheticOrg('trial-bounds');
    const trialStart = new Date('2026-06-01T00:00:00.000Z');
    const trialEnd = new Date('2026-06-15T00:00:00.000Z');

    const [sub] = await db
      .insert(organizationSubscriptions)
      .values({
        organizationId: org.id,
        planId: freeTrialPlanId,
        planCodeSnapshot: 'FREE_TRIAL',
        planNameSnapshot: freeTrialPlanName,
        billingCycle: 'TRIAL',
        currencySnapshot: 'USD',
        priceCentsSnapshot: 0,
        trialDaysSnapshot: 14,
        entitlementsSnapshot: baseTrialEntitlements,
        status: 'TRIALING',
        isCurrent: true,
        trialStartsAt: trialStart,
        trialEndsAt: trialEnd,
        currentPeriodStart: trialStart,
        currentPeriodEnd: trialEnd,
      })
      .returning();

    await insertFullEntitlements(org.id, new Set(['ERP:sales', 'ERP:crm']), 'TRIAL');

    // -1ms before expiry -> ALLOWED
    const beforeRes = await evaluateOrganizationSubscription(org.id, {
      now: new Date(trialEnd.getTime() - 1),
      requiredModule: { productKey: 'ERP', moduleKey: 'sales' },
    });
    assert.equal(beforeRes.allowed, true);
    assert.equal(beforeRes.statusCode, 200);
    assert.equal(beforeRes.effectiveStatus, 'TRIALING');

    // Exact expiry (0ms) -> EXPIRED
    const exactRes = await evaluateOrganizationSubscription(org.id, {
      now: new Date(trialEnd.getTime()),
    });
    assert.equal(exactRes.allowed, false);
    assert.equal(exactRes.statusCode, 403);
    assert.equal(exactRes.effectiveStatus, 'EXPIRED');
    assert.equal(exactRes.errorCode, StandardErrorCode.SUBSCRIPTION_EXPIRED);

    // +1ms after expiry -> EXPIRED
    const afterRes = await evaluateOrganizationSubscription(org.id, {
      now: new Date(trialEnd.getTime() + 1),
    });
    assert.equal(afterRes.allowed, false);
    assert.equal(afterRes.statusCode, 403);
    assert.equal(afterRes.effectiveStatus, 'EXPIRED');
    assert.equal(afterRes.errorCode, StandardErrorCode.SUBSCRIPTION_EXPIRED);

    // Verify evaluator remained read-only (stored status stayed 'TRIALING')
    const [reloaded] = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.id, sub.id));
    assert.equal(reloaded.status, 'TRIALING');
  });

  it('ACTIVE: allows period -1ms, denies at exact expiry and +1ms, allows perpetual LEGACY_ACTIVE, rejects unexpected null period', async () => {
    // 1. Timed ACTIVE subscription
    const orgPaid = await createSyntheticOrg('active-period');
    const periodStart = new Date('2026-07-01T00:00:00.000Z');
    const periodEnd = new Date('2026-08-01T00:00:00.000Z');

    await db.insert(organizationSubscriptions).values({
      organizationId: orgPaid.id,
      planId: commercialPlanId,
      planCodeSnapshot: createdPlanCodes[0],
      planNameSnapshot: 'Test Monthly Plan',
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 4900,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
    });
    await insertFullEntitlements(orgPaid.id, new Set(['ERP:sales', 'ERP:crm']), 'PLAN');

    const paidBefore = await evaluateOrganizationSubscription(orgPaid.id, {
      now: new Date(periodEnd.getTime() - 1),
    });
    assert.equal(paidBefore.allowed, true);
    assert.equal(paidBefore.effectiveStatus, 'ACTIVE');

    const paidExact = await evaluateOrganizationSubscription(orgPaid.id, {
      now: new Date(periodEnd.getTime()),
    });
    assert.equal(paidExact.allowed, false);
    assert.equal(paidExact.statusCode, 403);
    assert.equal(paidExact.errorCode, StandardErrorCode.SUBSCRIPTION_EXPIRED);

    const paidAfter = await evaluateOrganizationSubscription(orgPaid.id, {
      now: new Date(periodEnd.getTime() + 1),
    });
    assert.equal(paidAfter.allowed, false);
    assert.equal(paidAfter.errorCode, StandardErrorCode.SUBSCRIPTION_EXPIRED);

    // 2. Perpetual LEGACY_ACTIVE (currentPeriodEnd === null explicitly permitted)
    const orgLegacy = await createSyntheticOrg('legacy-perpetual');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgLegacy.id,
      planId: legacyPlanId,
      planCodeSnapshot: 'LEGACY_ACTIVE',
      planNameSnapshot: legacyPlanName,
      billingCycle: 'LEGACY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: [
        { productKey: 'ERP', moduleKey: 'sales' },
        { productKey: 'ERP', moduleKey: 'crm' },
        { productKey: 'ERP', moduleKey: 'purchase' },
        { productKey: 'ERP', moduleKey: 'inventory' },
        { productKey: 'ERP', moduleKey: 'hr' },
      ],
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: new Date('2024-01-01T00:00:00.000Z'),
      currentPeriodEnd: null,
    });
    await insertFullEntitlements(
      orgLegacy.id,
      new Set(['ERP:sales', 'ERP:crm', 'ERP:purchase', 'ERP:inventory', 'ERP:hr']),
      'PLAN'
    );

    const legacyEval = await evaluateOrganizationSubscription(orgLegacy.id, {
      now: new Date('2035-01-01T00:00:00.000Z'),
    });
    assert.equal(legacyEval.allowed, true);
    assert.equal(legacyEval.effectiveStatus, 'ACTIVE');

    // 3. Unexpected null period on non-perpetual MONTHLY ACTIVE fails closed as integrity error
    const orgNullMonthly = await createSyntheticOrg('null-monthly');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgNullMonthly.id,
      planId: commercialPlanId,
      planCodeSnapshot: createdPlanCodes[0],
      planNameSnapshot: 'Test Monthly Plan',
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 4900,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodStart: periodStart,
      currentPeriodEnd: null,
    });
    await insertFullEntitlements(orgNullMonthly.id, new Set(['ERP:sales', 'ERP:crm']), 'PLAN');

    const nullMonthlyRes = await evaluateOrganizationSubscription(orgNullMonthly.id, {
      now: new Date('2026-07-10T00:00:00.000Z'),
    });
    assert.equal(nullMonthlyRes.allowed, false);
    assert.equal(nullMonthlyRes.statusCode, 500);
    assert.equal(nullMonthlyRes.errorCode, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);
  });

  it('Cancellation, stored terminal states, and SUSPENDED (including elapsed original period and preSuspensionStatus) deny properly', async () => {
    const start = new Date('2026-08-01T00:00:00.000Z');
    const cancelAt = new Date('2026-08-10T12:00:00.000Z');
    const end = new Date('2026-09-01T00:00:00.000Z');

    // 1. Scheduled future cancellation boundary (-1ms, 0ms, +1ms)
    const orgCancel = await createSyntheticOrg('sched-cancel');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgCancel.id,
      planId: commercialPlanId,
      planCodeSnapshot: createdPlanCodes[0],
      planNameSnapshot: 'Test Monthly Plan',
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 4900,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      cancelAtPeriodEnd: true,
      cancellationRequestedAt: start,
      cancellationEffectiveAt: cancelAt,
      currentPeriodStart: start,
      currentPeriodEnd: end,
    });
    await insertFullEntitlements(orgCancel.id, new Set(['ERP:sales', 'ERP:crm']), 'PLAN');

    const beforeCancel = await evaluateOrganizationSubscription(orgCancel.id, {
      now: new Date(cancelAt.getTime() - 1),
    });
    assert.equal(beforeCancel.allowed, true);

    const exactCancel = await evaluateOrganizationSubscription(orgCancel.id, {
      now: new Date(cancelAt.getTime()),
    });
    assert.equal(exactCancel.allowed, false);
    assert.equal(exactCancel.effectiveStatus, 'CANCELLED');
    assert.equal(exactCancel.errorCode, StandardErrorCode.SUBSCRIPTION_CANCELLED);

    const afterCancel = await evaluateOrganizationSubscription(orgCancel.id, {
      now: new Date(cancelAt.getTime() + 1),
    });
    assert.equal(afterCancel.allowed, false);
    assert.equal(afterCancel.errorCode, StandardErrorCode.SUBSCRIPTION_CANCELLED);

    // 2. Stored CANCELLED
    const orgStoredCancelled = await createSyntheticOrg('stored-cancelled');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgStoredCancelled.id,
      planId: commercialPlanId,
      planCodeSnapshot: createdPlanCodes[0],
      planNameSnapshot: 'Test Monthly Plan',
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 4900,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'CANCELLED',
      isCurrent: true,
      endedAt: cancelAt,
    });
    await insertFullEntitlements(orgStoredCancelled.id, new Set(['ERP:sales', 'ERP:crm']), 'PLAN');
    const storedCancelRes = await evaluateOrganizationSubscription(orgStoredCancelled.id);
    assert.equal(storedCancelRes.allowed, false);
    assert.equal(storedCancelRes.errorCode, StandardErrorCode.SUBSCRIPTION_CANCELLED);

    // 3. Stored EXPIRED
    const orgStoredExpired = await createSyntheticOrg('stored-expired');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgStoredExpired.id,
      planId: commercialPlanId,
      planCodeSnapshot: createdPlanCodes[0],
      planNameSnapshot: 'Test Monthly Plan',
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 4900,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'EXPIRED',
      isCurrent: true,
      endedAt: end,
    });
    await insertFullEntitlements(orgStoredExpired.id, new Set(['ERP:sales', 'ERP:crm']), 'PLAN');
    const storedExpRes = await evaluateOrganizationSubscription(orgStoredExpired.id);
    assert.equal(storedExpRes.allowed, false);
    assert.equal(storedExpRes.errorCode, StandardErrorCode.SUBSCRIPTION_EXPIRED);

    // 4. Stored SUSPENDED (preSuspension ACTIVE, unexpired + elapsed period both denied & never auto-reactivated)
    const orgSuspActive = await createSyntheticOrg('susp-active');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgSuspActive.id,
      planId: commercialPlanId,
      planCodeSnapshot: createdPlanCodes[0],
      planNameSnapshot: 'Test Monthly Plan',
      billingCycle: 'MONTHLY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 4900,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'SUSPENDED',
      preSuspensionStatus: 'ACTIVE',
      isCurrent: true,
      suspendedAt: start,
      currentPeriodStart: start,
      currentPeriodEnd: end,
    });
    await insertFullEntitlements(orgSuspActive.id, new Set(['ERP:sales', 'ERP:crm']), 'PLAN');

    const suspUnexpired = await evaluateOrganizationSubscription(orgSuspActive.id, {
      now: new Date(start.getTime() + 1000),
    });
    assert.equal(suspUnexpired.allowed, false);
    assert.equal(suspUnexpired.errorCode, StandardErrorCode.SUBSCRIPTION_SUSPENDED);

    const suspElapsed = await evaluateOrganizationSubscription(orgSuspActive.id, {
      now: new Date(end.getTime() + 5000),
    });
    assert.equal(suspElapsed.allowed, false);
    assert.equal(suspElapsed.errorCode, StandardErrorCode.SUBSCRIPTION_SUSPENDED);

    // 5. Stored SUSPENDED (preSuspension TRIALING)
    const orgSuspTrial = await createSyntheticOrg('susp-trial');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgSuspTrial.id,
      planId: freeTrialPlanId,
      planCodeSnapshot: 'FREE_TRIAL',
      planNameSnapshot: freeTrialPlanName,
      billingCycle: 'TRIAL',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 14,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'SUSPENDED',
      preSuspensionStatus: 'TRIALING',
      isCurrent: true,
      suspendedAt: start,
      trialStartsAt: start,
      trialEndsAt: end,
    });
    await insertFullEntitlements(orgSuspTrial.id, new Set(['ERP:sales', 'ERP:crm']), 'TRIAL');
    const suspTrialRes = await evaluateOrganizationSubscription(orgSuspTrial.id, {
      now: new Date(start.getTime() + 1000),
    });
    assert.equal(suspTrialRes.allowed, false);
    assert.equal(suspTrialRes.errorCode, StandardErrorCode.SUBSCRIPTION_SUSPENDED);

    // 6. Suspended organization while subscription is ACTIVE
    const orgEntitySusp = await createSyntheticOrg('org-entity-susp', 'SUSPENDED');
    await db.insert(organizationSubscriptions).values({
      organizationId: orgEntitySusp.id,
      planId: legacyPlanId,
      planCodeSnapshot: 'LEGACY_ACTIVE',
      planNameSnapshot: legacyPlanName,
      billingCycle: 'LEGACY',
      currencySnapshot: 'USD',
      priceCentsSnapshot: 0,
      trialDaysSnapshot: 0,
      entitlementsSnapshot: baseTrialEntitlements,
      status: 'ACTIVE',
      isCurrent: true,
      currentPeriodEnd: null,
    });
    await insertFullEntitlements(orgEntitySusp.id, new Set(['ERP:sales', 'ERP:crm']), 'PLAN');
    const orgSuspRes = await evaluateOrganizationSubscription(orgEntitySusp.id);
    assert.equal(orgSuspRes.allowed, false);
    assert.equal(orgSuspRes.errorCode, StandardErrorCode.ORGANIZATION_SUSPENDED);
  });

  it('Entitlement catalog (all 7 pairs + unknown pair), MANUAL_OVERRIDE/ADDON preservation, historical snapshot independence, and integrity failures', async () => {
    const start = new Date('2026-09-01T00:00:00.000Z');
    const end = new Date('2026-09-11T00:00:00.000Z'); // 10-day historical trial snapshot

    // 1. Missing current subscription (0 rows)
    const orgMissingSub = await createSyntheticOrg('missing-sub');
    const missingRes = await evaluateOrganizationSubscription(orgMissingSub.id);
    assert.equal(missingRes.allowed, false);
    assert.equal(missingRes.statusCode, 403);
    assert.equal(missingRes.errorCode, StandardErrorCode.SUBSCRIPTION_REQUIRED);

    // 2. Historical snapshot (10-day trial, ERP:sales only) + MANUAL_OVERRIDE + ADDON
    const orgHist = await createSyntheticOrg('hist-overrides');
    const [histSub] = await db
      .insert(organizationSubscriptions)
      .values({
        organizationId: orgHist.id,
        planId: freeTrialPlanId,
        planCodeSnapshot: 'FREE_TRIAL',
        planNameSnapshot: freeTrialPlanName,
        billingCycle: 'TRIAL',
        currencySnapshot: 'USD',
        priceCentsSnapshot: 0,
        trialDaysSnapshot: 10, // historical snapshot differs from current env 14 days
        entitlementsSnapshot: [
          { productKey: 'ERP', moduleKey: 'sales' },
          { productKey: 'ERP', moduleKey: 'crm' },
        ],
        status: 'TRIALING',
        isCurrent: true,
        trialStartsAt: start,
        trialEndsAt: end,
      })
      .returning();

    await db.insert(organizationEntitlements).values([
      { organizationId: orgHist.id, productKey: 'ERP', moduleKey: 'sales', isEnabled: true, source: 'TRIAL' },
      { organizationId: orgHist.id, productKey: 'ERP', moduleKey: 'crm', isEnabled: false, source: 'MANUAL_OVERRIDE', overrideReason: 'Disabled by admin' },
      { organizationId: orgHist.id, productKey: 'ERP', moduleKey: 'purchase', isEnabled: false, source: 'TRIAL' },
      { organizationId: orgHist.id, productKey: 'ERP', moduleKey: 'inventory', isEnabled: false, source: 'TRIAL' },
      { organizationId: orgHist.id, productKey: 'ERP', moduleKey: 'hr', isEnabled: false, source: 'TRIAL' },
      { organizationId: orgHist.id, productKey: 'E-COMMERCE', moduleKey: 'ecommerce', isEnabled: false, source: 'TRIAL' },
      { organizationId: orgHist.id, productKey: 'WEBSITE', moduleKey: 'website', isEnabled: true, source: 'ADDON', overrideReason: 'Website add-on' },
    ]);

    const evalNow = new Date(start.getTime() + 1000);
    for (const pair of SUPPORTED_ENTITLEMENT_CATALOG) {
      const res = await evaluateOrganizationSubscription(orgHist.id, {
        now: evalNow,
        requiredModule: pair,
      });
      const expected =
        (pair.productKey === 'ERP' && pair.moduleKey === 'sales') ||
        (pair.productKey === 'WEBSITE' && pair.moduleKey === 'website');
      assert.equal(res.allowed, expected, `Unexpected result for ${pair.productKey}:${pair.moduleKey}`);
      if (!expected) {
        assert.equal(res.statusCode, 403);
        assert.equal(res.errorCode, StandardErrorCode.MODULE_NOT_ENTITLED);
      }
    }

    // Unknown product/module pair fails closed
    const unknownRes = await evaluateOrganizationSubscription(orgHist.id, {
      now: evalNow,
      requiredModule: { productKey: 'ERP', moduleKey: 'billing' },
    });
    assert.equal(unknownRes.allowed, false);
    assert.equal(unknownRes.statusCode, 403);
    assert.equal(unknownRes.errorCode, StandardErrorCode.MODULE_NOT_ENTITLED);

    // 3. Flipped base entitlement state contradicting snapshot -> 500 SUBSCRIPTION_INTEGRITY_ERROR
    await db
      .update(organizationEntitlements)
      .set({ isEnabled: true })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgHist.id),
          eq(organizationEntitlements.moduleKey, 'purchase')
        )
      );
    const flippedRes = await evaluateOrganizationSubscription(orgHist.id, { now: evalNow });
    assert.equal(flippedRes.allowed, false);
    assert.equal(flippedRes.statusCode, 500);
    assert.equal(flippedRes.errorCode, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);

    // Restore purchase, break source -> 500 SUBSCRIPTION_INTEGRITY_ERROR
    await db
      .update(organizationEntitlements)
      .set({ isEnabled: false, source: 'PLAN' })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgHist.id),
          eq(organizationEntitlements.moduleKey, 'purchase')
        )
      );
    const badSrcRes = await evaluateOrganizationSubscription(orgHist.id, { now: evalNow });
    assert.equal(badSrcRes.allowed, false);
    assert.equal(badSrcRes.statusCode, 500);
    assert.equal(badSrcRes.errorCode, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);

    // 4. Plan code snapshot mismatch -> 500 SUBSCRIPTION_INTEGRITY_ERROR
    await db
      .update(organizationEntitlements)
      .set({ source: 'TRIAL' })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgHist.id),
          eq(organizationEntitlements.moduleKey, 'purchase')
        )
      );
    await db
      .update(organizationSubscriptions)
      .set({ planCodeSnapshot: 'LEGACY_ACTIVE' })
      .where(eq(organizationSubscriptions.id, histSub.id));
    const mismatchPlanRes = await evaluateOrganizationSubscription(orgHist.id, { now: evalNow });
    assert.equal(mismatchPlanRes.allowed, false);
    assert.equal(mismatchPlanRes.statusCode, 500);
    assert.equal(mismatchPlanRes.errorCode, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);

    // Restore planCodeSnapshot, delete 1 entitlement row -> 500 SUBSCRIPTION_INTEGRITY_ERROR
    await db
      .update(organizationSubscriptions)
      .set({ planCodeSnapshot: 'FREE_TRIAL' })
      .where(eq(organizationSubscriptions.id, histSub.id));
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgHist.id),
          eq(organizationEntitlements.moduleKey, 'ecommerce')
        )
      );
    const missingEntRes = await evaluateOrganizationSubscription(orgHist.id, { now: evalNow });
    assert.equal(missingEntRes.allowed, false);
    assert.equal(missingEntRes.statusCode, 500);
    assert.equal(missingEntRes.errorCode, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);

    // 5. Stubbed executor cases for DB-constrained impossible states:
    // multiple current subs, invalid plan FK, duplicate entitlement row, invalid product/module pair
    const fakeSub = { ...histSub };
    const makeStubExecutor = (mode: 'dup_current' | 'missing_plan' | 'dup_ent' | 'bad_pair') => {
      let selectIdx = 0;
      return {
        select: () => ({
          from: () => ({
            where: () => {
              selectIdx += 1;
              if (selectIdx === 1) {
                return { limit: async () => [{ id: orgHist.id, status: 'ACTIVE' }] };
              }
              if (selectIdx === 2) {
                return Promise.resolve(
                  mode === 'dup_current'
                    ? [fakeSub, { ...fakeSub, id: 'dup-sub-id' }]
                    : [fakeSub]
                );
              }
              if (selectIdx === 3) {
                return {
                  limit: async () =>
                    mode === 'missing_plan' ? [] : [{ id: freeTrialPlanId, code: 'FREE_TRIAL' }],
                };
              }
              const baseRow = {
                id: 'ent-1',
                organizationId: orgHist.id,
                productKey: 'ERP',
                moduleKey: 'sales',
                isEnabled: true,
                source: 'TRIAL',
                overrideReason: null,
                backfillBatchId: null,
                updatedByUserId: null,
                createdAt: new Date(),
                updatedAt: new Date(),
              };
              if (mode === 'dup_ent') {
                return Promise.resolve([baseRow, { ...baseRow, id: 'ent-2' }]);
              }
              return Promise.resolve([{ ...baseRow, productKey: 'FAKE', moduleKey: 'mod' }]);
            },
          }),
        }),
      } as any;
    };

    for (const mode of ['dup_current', 'missing_plan', 'dup_ent', 'bad_pair'] as const) {
      const stubRes = await evaluateOrganizationSubscription(orgHist.id, {
        now: evalNow,
        executor: makeStubExecutor(mode),
      });
      assert.equal(stubRes.allowed, false);
      assert.equal(stubRes.statusCode, 500, `Expected 500 for stub mode=${mode}`);
      assert.equal(stubRes.errorCode, StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR);
    }
  });
});
