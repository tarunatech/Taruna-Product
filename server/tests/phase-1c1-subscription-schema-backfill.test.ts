import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { eq, inArray, and, sql } from 'drizzle-orm';
import { db } from '../src/database/db';
import { config } from '../src/config';
import {
  organizations,
  subscriptionPlans,
  organizationSubscriptions,
  organizationEntitlements,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../src/database/schema';
import {
  validateCurrencyConfig,
  validateTrialConfig,
  validateSubscriptionConfig,
  MIN_SUBSCRIPTION_TRIAL_DAYS,
  MAX_SUBSCRIPTION_TRIAL_DAYS,
  SubscriptionConfigInput,
} from '../src/config/subscriptionConfig';
import { seedSubscriptionPlans } from '../src/database/seed-subscription-plans';
import { backfillOrganizationSubscriptions } from '../src/database/backfill-org-subscriptions';
import { verifySubscriptionCoverage } from '../src/database/verify-subscription-coverage';

const TEST_SUB_ENV: SubscriptionConfigInput = {
  SUBSCRIPTION_TRIAL_DAYS: '10',
  SUBSCRIPTION_CURRENCY: 'USD',
  SUBSCRIPTION_SUPPORTED_CURRENCIES: 'USD,INR',
  SUBSCRIPTION_TRIAL_MODULES: 'ERP:sales,ERP:crm',
  SUBSCRIPTION_ENFORCEMENT_ENABLED: 'false',
};

describe('Phase 1C.1 — Subscription Schema, Config Validation, Seeding & Backfill Tests', () => {
  const createdOrgIds: string[] = [];
  const createdBatchIds: string[] = [];
  const createdManualPlanCodes: string[] = [];
  let hadLegacyBeforeTest = false;
  let hadTrialBeforeTest = false;

  before(async () => {
    const existingPlans = await db
      .select({ code: subscriptionPlans.code })
      .from(subscriptionPlans)
      .where(inArray(subscriptionPlans.code, ['LEGACY_ACTIVE', 'FREE_TRIAL']));
    hadLegacyBeforeTest = existingPlans.some((p) => p.code === 'LEGACY_ACTIVE');
    hadTrialBeforeTest = existingPlans.some((p) => p.code === 'FREE_TRIAL');
  });

  after(async () => {
    if (createdBatchIds.length > 0) {
      await db
        .delete(organizationEntitlements)
        .where(inArray(organizationEntitlements.backfillBatchId, createdBatchIds));
      await db
        .delete(organizationSubscriptions)
        .where(inArray(organizationSubscriptions.backfillBatchId, createdBatchIds));
    }

    if (createdOrgIds.length > 0) {
      await db
        .delete(organizationEntitlements)
        .where(inArray(organizationEntitlements.organizationId, createdOrgIds));
      await db
        .delete(organizationSubscriptions)
        .where(inArray(organizationSubscriptions.organizationId, createdOrgIds));
      await db.delete(organizations).where(inArray(organizations.id, createdOrgIds));
    }

    const planCodesToRemove: string[] = [...createdManualPlanCodes];
    if (!hadLegacyBeforeTest) planCodesToRemove.push('LEGACY_ACTIVE');
    if (!hadTrialBeforeTest) planCodesToRemove.push('FREE_TRIAL');
    if (planCodesToRemove.length > 0) {
      await db.delete(subscriptionPlans).where(inArray(subscriptionPlans.code, planCodesToRemove));
    }
  });

  describe('1. Explicit Configuration & Enforcement Safety', () => {
    it('Default config keeps subscription enforcement disabled', () => {
      assert.equal(config.subscription.enforcementEnabled, false);
    });

    it('Rejects missing or unsupported currency without silent fallback to USD', () => {
      assert.throws(
        () => validateCurrencyConfig({ SUBSCRIPTION_SUPPORTED_CURRENCIES: 'USD,INR' }),
        /SUBSCRIPTION_CURRENCY is required/i
      );
      assert.throws(
        () =>
          validateCurrencyConfig({
            SUBSCRIPTION_CURRENCY: 'XYZ',
            SUBSCRIPTION_SUPPORTED_CURRENCIES: 'USD,INR',
          }),
        /Invalid SUBSCRIPTION_CURRENCY/i
      );
      assert.throws(
        () =>
          validateCurrencyConfig({
            SUBSCRIPTION_CURRENCY: 'EUR',
            SUBSCRIPTION_SUPPORTED_CURRENCIES: 'USD,INR',
          }),
        /must be included in SUBSCRIPTION_SUPPORTED_CURRENCIES/i
      );
    });

    it('Rejects missing or invalid trial configuration without silent fallback to 14 days', () => {
      assert.throws(
        () =>
          validateTrialConfig({
            SUBSCRIPTION_TRIAL_MODULES: 'ERP:sales',
          }),
        /SUBSCRIPTION_TRIAL_DAYS is required/i
      );
      assert.throws(
        () =>
          validateTrialConfig({
            SUBSCRIPTION_TRIAL_DAYS: '0',
            SUBSCRIPTION_TRIAL_MODULES: 'ERP:sales',
          }),
        /between 1 and 365/i
      );
      assert.throws(
        () =>
          validateTrialConfig({
            SUBSCRIPTION_TRIAL_DAYS: String(MAX_SUBSCRIPTION_TRIAL_DAYS + 1),
            SUBSCRIPTION_TRIAL_MODULES: 'ERP:sales',
          }),
        /between 1 and 365/i
      );
      const minTrial = validateTrialConfig({
        SUBSCRIPTION_TRIAL_DAYS: String(MIN_SUBSCRIPTION_TRIAL_DAYS),
        SUBSCRIPTION_TRIAL_MODULES: 'ERP:sales',
      });
      assert.equal(minTrial.trialDays, MIN_SUBSCRIPTION_TRIAL_DAYS);
      const maxTrial = validateTrialConfig({
        SUBSCRIPTION_TRIAL_DAYS: String(MAX_SUBSCRIPTION_TRIAL_DAYS),
        SUBSCRIPTION_TRIAL_MODULES: 'ERP:sales',
      });
      assert.equal(maxTrial.trialDays, MAX_SUBSCRIPTION_TRIAL_DAYS);
      assert.throws(
        () =>
          validateTrialConfig({
            SUBSCRIPTION_TRIAL_DAYS: '10',
            SUBSCRIPTION_TRIAL_MODULES: 'ERP:website',
          }),
        /Invalid product\/module pair/i
      );
    });

    it('Accepts valid explicit configuration accurately', () => {
      const parsed = validateSubscriptionConfig(TEST_SUB_ENV);
      assert.equal(parsed.currency, 'USD');
      assert.equal(parsed.trialDays, 10);
      assert.deepEqual(parsed.supportedCurrencies, ['USD', 'INR']);
      assert.equal(parsed.trialEntitlements.length, 2);
      assert.equal(parsed.enforcementEnabled, false);
    });
  });

  describe('2. Plan Seeding (LEGACY_ACTIVE & FREE_TRIAL Only)', () => {
    it('Seeds only LEGACY_ACTIVE and FREE_TRIAL idempotently and never overwrites manual edits', async () => {
      const first = await seedSubscriptionPlans(TEST_SUB_ENV);
      assert.ok(first.legacyPlan.id);
      assert.ok(first.trialPlan.id);

      const allPlans = await db.select().from(subscriptionPlans);
      const commercial = allPlans.filter((p) =>
        ['STARTER', 'GROWTH', 'ENTERPRISE'].includes(p.code)
      );
      assert.equal(commercial.length, 0);

      const [legacy] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'));
      const [trial] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.code, 'FREE_TRIAL'));

      assert.equal(legacy.isActive, true);
      assert.equal(legacy.isPublic, false);
      assert.equal(legacy.isDefaultTrial, false);
      assert.equal(legacy.priceMonthlyCents, 0);
      assert.equal(legacy.trialDays, 0);
      assert.equal(legacy.defaultEntitlements.length, 5);

      assert.equal(trial.isActive, true);
      assert.equal(trial.isDefaultTrial, true);
      assert.equal(trial.priceMonthlyCents, 0);
      if (first.trialPlan.created) {
        assert.equal(first.currency, 'USD');
        assert.equal(first.trialDays, 10);
        assert.equal(trial.trialDays, 10);
      } else {
        assert.ok(
          trial.trialDays >= MIN_SUBSCRIPTION_TRIAL_DAYS &&
            trial.trialDays <= MAX_SUBSCRIPTION_TRIAL_DAYS
        );
      }

      // Manually edit FREE_TRIAL description and re-seed: must NOT overwrite manual edits
      const originalDescription = trial.description;
      try {
        await db
          .update(subscriptionPlans)
          .set({ description: 'Manually tuned description' })
          .where(eq(subscriptionPlans.id, trial.id));

        const second = await seedSubscriptionPlans(TEST_SUB_ENV);
        assert.equal(second.legacyPlan.created, false);
        assert.equal(second.trialPlan.created, false);

        const [recheckedTrial] = await db
          .select()
          .from(subscriptionPlans)
          .where(eq(subscriptionPlans.id, trial.id));
        assert.equal(recheckedTrial.description, 'Manually tuned description');
      } finally {
        await db
          .update(subscriptionPlans)
          .set({ description: originalDescription })
          .where(eq(subscriptionPlans.id, trial.id));
      }
    });
  });

  describe('3. PostgreSQL Schema Constraints, FKs & Global Audit Table', () => {
    it('Rejects invalid currency and negative numeric constraints at database level', async () => {
      const badCode = `TEST_BAD_PLAN_${Date.now()}`;
      createdManualPlanCodes.push(badCode);

      await assert.rejects(
        async () => {
          await db.insert(subscriptionPlans).values({
            code: badCode,
            name: 'Invalid Currency Plan',
            currency: 'XYZ',
            priceMonthlyCents: 0,
            priceYearlyCents: 0,
            trialDays: 0,
            defaultEntitlements: [],
          });
        },
        /sub_plans_currency_check/i
      );

      await assert.rejects(
        async () => {
          await db.insert(subscriptionPlans).values({
            code: badCode,
            name: 'Negative Trial Plan',
            currency: 'USD',
            priceMonthlyCents: -1,
            priceYearlyCents: 0,
            trialDays: 0,
            defaultEntitlements: [],
          });
        },
        /sub_plans_nonneg_check/i
      );
    });

    it('Enforces valid product/module CHECK constraint, historical immutability, single current sub & ON DELETE RESTRICT', async () => {
      const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const [org] = await db
        .insert(organizations)
        .values({
          name: `Phase1C1 Constraint Org ${suffix}`,
          slug: `p1c1-const-${suffix}`,
          status: 'ACTIVE',
        })
        .returning();
      createdOrgIds.push(org.id);

      const [legacyPlan] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'));

      // Invalid product/module pair fails DB CHECK
      await assert.rejects(
        async () => {
          await db.execute(
            sql`INSERT INTO organization_entitlements (organization_id, product_key, module_key, is_enabled, source)
                VALUES (${org.id}, 'ERP', 'website', true, 'PLAN')`
          );
        },
        /org_entitlements_product_module_check/i
      );

      // Historical row without superseded_at and ended_at fails CHECK
      await assert.rejects(
        async () => {
          await db.insert(organizationSubscriptions).values({
            organizationId: org.id,
            planId: legacyPlan.id,
            planCodeSnapshot: legacyPlan.code,
            planNameSnapshot: legacyPlan.name,
            billingCycle: 'LEGACY',
            currencySnapshot: 'USD',
            priceCentsSnapshot: 0,
            trialDaysSnapshot: 0,
            entitlementsSnapshot: legacyPlan.defaultEntitlements,
            status: 'EXPIRED',
            isCurrent: false,
          });
        },
        /org_subs_historical_immut_check/i
      );

      // Insert 1 current subscription
      const [sub] = await db
        .insert(organizationSubscriptions)
        .values({
          organizationId: org.id,
          planId: legacyPlan.id,
          planCodeSnapshot: legacyPlan.code,
          planNameSnapshot: legacyPlan.name,
          billingCycle: 'LEGACY',
          currencySnapshot: 'USD',
          priceCentsSnapshot: 0,
          trialDaysSnapshot: 0,
          entitlementsSnapshot: legacyPlan.defaultEntitlements,
          status: 'ACTIVE',
          isCurrent: true,
        })
        .returning();
      assert.ok(sub.id);

      // Duplicate is_current = true fails partial unique index
      await assert.rejects(
        async () => {
          await db.insert(organizationSubscriptions).values({
            organizationId: org.id,
            planId: legacyPlan.id,
            planCodeSnapshot: legacyPlan.code,
            planNameSnapshot: legacyPlan.name,
            billingCycle: 'LEGACY',
            currencySnapshot: 'USD',
            priceCentsSnapshot: 0,
            trialDaysSnapshot: 0,
            entitlementsSnapshot: legacyPlan.defaultEntitlements,
            status: 'ACTIVE',
            isCurrent: true,
          });
        },
        /org_subs_single_current_unique_idx/i
      );

      // ON DELETE RESTRICT prevents deleting org with subscription history
      await assert.rejects(
        async () => {
          await db.delete(organizations).where(eq(organizations.id, org.id));
        },
        /violates foreign key constraint/i
      );

      // Verify global audit log table writes global operations without requiring organizationId
      const [globalLog] = await db
        .insert(platformGlobalAuditLogs)
        .values({
          actorPlatformRole: 'PLATFORM_OWNER',
          action: 'PLAN_VERIFIED',
          targetType: 'PLAN',
          targetId: legacyPlan.id,
          newValues: { code: 'LEGACY_ACTIVE' },
        })
        .returning();
      assert.equal(globalLog.targetOrganizationId, null);
      await db.delete(platformGlobalAuditLogs).where(eq(platformGlobalAuditLogs.id, globalLog.id));
    });
  });

  describe('4. Backfill Dry-Run, Execute, Concurrency, Overrides & Coverage Verifier', () => {
    it('Dry-run makes zero writes, execute provisions LEGACY_ACTIVE + 7 entitlements, preserves MANUAL_OVERRIDE/ADDON, is idempotent and concurrent-safe', async () => {
      const ts = Date.now();
      const [orgClean] = await db
        .insert(organizations)
        .values({ name: `P1C1 Backfill Clean ${ts}`, slug: `p1c1-bf-clean-${ts}` })
        .returning();
      const [orgOverride] = await db
        .insert(organizations)
        .values({ name: `P1C1 Backfill Override ${ts}`, slug: `p1c1-bf-ovr-${ts}` })
        .returning();
      const [orgLegitLegacy] = await db
        .insert(organizations)
        .values({ name: `P1C1 Legit NonBatch ${ts}`, slug: `p1c1-legit-${ts}` })
        .returning();
      createdOrgIds.push(orgClean.id, orgOverride.id, orgLegitLegacy.id);

      // Pre-create MANUAL_OVERRIDE and ADDON on orgOverride before backfill runs
      await db.insert(organizationEntitlements).values([
        {
          organizationId: orgOverride.id,
          productKey: 'ERP',
          moduleKey: 'crm',
          isEnabled: false,
          source: 'MANUAL_OVERRIDE',
          overrideReason: 'Disabled manually prior to rollout',
        },
        {
          organizationId: orgOverride.id,
          productKey: 'WEBSITE',
          moduleKey: 'website',
          isEnabled: true,
          source: 'ADDON',
          overrideReason: 'Early Website add-on',
        },
      ]);

      // Pre-create a non-backfill (null backfillBatchId) LEGACY_ACTIVE subscription on orgLegitLegacy
      const [legacyPlan] = await db
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'));
      await db.insert(organizationSubscriptions).values({
        organizationId: orgLegitLegacy.id,
        planId: legacyPlan.id,
        planCodeSnapshot: 'LEGACY_ACTIVE',
        planNameSnapshot: legacyPlan.name,
        billingCycle: 'LEGACY',
        currencySnapshot: legacyPlan.currency,
        priceCentsSnapshot: 0,
        trialDaysSnapshot: 0,
        entitlementsSnapshot: legacyPlan.defaultEntitlements,
        status: 'ACTIVE',
        isCurrent: true,
        backfillBatchId: null,
      });

      // 1. Dry-run performs zero writes for orgClean
      const dryReport = await backfillOrganizationSubscriptions({
        dryRun: true,
        organizationIds: [orgClean.id, orgOverride.id, orgLegitLegacy.id],
      });
      assert.equal(dryReport.dryRun, true);
      assert.equal(dryReport.createdSubscriptionIds.length, 0);
      assert.equal(dryReport.createdEntitlementIds.length, 0);

      const cleanSubCheck = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgClean.id));
      assert.equal(cleanSubCheck.length, 0);

      // 2. Concurrent execute backfill runs cannot create duplicate current subscriptions
      const batchA = `test_batch_a_${ts}`;
      const batchB = `test_batch_b_${ts}`;
      createdBatchIds.push(batchA, batchB);
      const scopedOrgIds = [orgClean.id, orgOverride.id, orgLegitLegacy.id];

      const [resA, resB] = await Promise.all([
        backfillOrganizationSubscriptions({
          dryRun: false,
          batchId: batchA,
          organizationIds: scopedOrgIds,
        }),
        backfillOrganizationSubscriptions({
          dryRun: false,
          batchId: batchB,
          organizationIds: scopedOrgIds,
        }),
      ]);
      assert.equal(resA.failedCount, 0);
      assert.equal(resB.failedCount, 0);

      // orgClean has 1 ACTIVE LEGACY_ACTIVE sub (never TRIALING) and all 7 entitlement rows
      const cleanSubs = await db
        .select()
        .from(organizationSubscriptions)
        .where(
          and(
            eq(organizationSubscriptions.organizationId, orgClean.id),
            eq(organizationSubscriptions.isCurrent, true)
          )
        );
      assert.equal(cleanSubs.length, 1);
      assert.equal(cleanSubs[0].status, 'ACTIVE');
      assert.equal(cleanSubs[0].planCodeSnapshot, 'LEGACY_ACTIVE');
      assert.equal(cleanSubs[0].billingCycle, 'LEGACY');
      assert.equal(cleanSubs[0].trialEndsAt, null);

      const cleanEnts = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgClean.id));
      assert.equal(cleanEnts.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
      assert.equal(
        cleanEnts.filter((e) => e.productKey === 'ERP' && e.isEnabled).length,
        5
      );
      assert.equal(
        cleanEnts.find((e) => e.productKey === 'E-COMMERCE')?.isEnabled,
        false
      );
      assert.equal(
        cleanEnts.find((e) => e.productKey === 'WEBSITE')?.isEnabled,
        false
      );

      // orgOverride preserved MANUAL_OVERRIDE (crm=false) and ADDON (website=true)
      const overrideEnts = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgOverride.id));
      assert.equal(overrideEnts.length, 7);
      const crmRow = overrideEnts.find((e) => e.moduleKey === 'crm');
      const webRow = overrideEnts.find((e) => e.moduleKey === 'website');
      assert.equal(crmRow?.isEnabled, false);
      assert.equal(crmRow?.source, 'MANUAL_OVERRIDE');
      assert.equal(webRow?.isEnabled, true);
      assert.equal(webRow?.source, 'ADDON');

      // 3. Re-running backfill is strict no-op for already completed test orgs
      const repeatBatch = `test_batch_repeat_${ts}`;
      createdBatchIds.push(repeatBatch);
      const repeatRes = await backfillOrganizationSubscriptions({
        dryRun: false,
        batchId: repeatBatch,
        organizationIds: scopedOrgIds,
      });
      const orgCleanRepeat = repeatRes.organizations.find((o) => o.organizationId === orgClean.id);
      assert.equal(orgCleanRepeat?.status, 'SKIPPED');

      // 4. Rollback by batchId does NOT overlap with legitimate null-batch LEGACY_ACTIVE sub on orgLegitLegacy
      await db
        .delete(organizationEntitlements)
        .where(inArray(organizationEntitlements.backfillBatchId, [batchA, batchB, repeatBatch]));
      await db
        .delete(organizationSubscriptions)
        .where(inArray(organizationSubscriptions.backfillBatchId, [batchA, batchB, repeatBatch]));

      const [legitRemaining] = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgLegitLegacy.id));
      assert.ok(legitRemaining);
      assert.equal(legitRemaining.backfillBatchId, null);

      // 5. Coverage verifier detects uncovered orgClean (after rollback removed its batch sub)
      const coverageReport = await verifySubscriptionCoverage(TEST_SUB_ENV);
      assert.equal(coverageReport.ok, false);
      assert.ok(coverageReport.metrics.orgsMissingCurrentSubscription >= 1);
      assert.equal(coverageReport.metrics.duplicateCurrentSubscriptions, 0);
      assert.equal(coverageReport.metrics.duplicateEntitlementRows, 0);
      assert.equal(coverageReport.metrics.invalidEntitlementPairs, 0);
      assert.equal(coverageReport.metrics.hasLegacyPlan, true);
      assert.equal(coverageReport.metrics.hasDefaultTrialPlan, true);
    });
  });
});
