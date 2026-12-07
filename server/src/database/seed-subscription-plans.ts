import { eq, sql } from 'drizzle-orm';
import { db, pool } from './db';
import {
  subscriptionPlans,
  LEGACY_ACTIVE_ENTITLEMENTS,
  SubscriptionPlanEntity,
} from './schema';
import {
  validateSubscriptionConfig,
  SubscriptionConfigInput,
} from '../config/subscriptionConfig';
import { logger } from '../common/utils/logger';

export interface SeedSubscriptionPlansResult {
  currency: string;
  trialDays: number;
  legacyPlan: {
    id: string;
    code: string;
    created: boolean;
  };
  trialPlan: {
    id: string;
    code: string;
    created: boolean;
  };
}

const SEED_PLANS_LOCK_KEY = 'taruna_erp:seed_subscription_plans';

/**
 * Idempotently seeds ONLY the two foundational SaaS plans (`LEGACY_ACTIVE` and `FREE_TRIAL`).
 * - Requires explicit valid configuration (never falls back to hardcoded trial days or USD).
 * - Preserves manually edited plan rows if already present.
 * - Never seeds unapproved commercial tiers.
 */
export async function seedSubscriptionPlans(
  envSource: SubscriptionConfigInput = process.env
): Promise<SeedSubscriptionPlansResult> {
  const cfg = validateSubscriptionConfig(envSource);

  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${SEED_PLANS_LOCK_KEY}))`);

    // 1. Ensure LEGACY_ACTIVE plan exists (preserve existing row if manually modified)
    const [existingLegacy] = await tx
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'))
      .limit(1);

    let legacyPlan: SubscriptionPlanEntity;
    let legacyCreated = false;

    if (existingLegacy) {
      legacyPlan = existingLegacy;
    } else {
      const [insertedLegacy] = await tx
        .insert(subscriptionPlans)
        .values({
          code: 'LEGACY_ACTIVE',
          name: 'Legacy Active Plan',
          description: 'Grandfathered active ERP entitlement plan for existing organizations',
          currency: cfg.currency,
          priceMonthlyCents: 0,
          priceYearlyCents: 0,
          trialDays: 0,
          defaultEntitlements: [...LEGACY_ACTIVE_ENTITLEMENTS],
          limits: {},
          isActive: true,
          isDefaultTrial: false,
          isPublic: false,
        })
        .returning();
      legacyPlan = insertedLegacy;
      legacyCreated = true;
    }

    // 2. Ensure FREE_TRIAL plan exists (preserve existing row if manually modified)
    const [existingTrial] = await tx
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'))
      .limit(1);

    let trialPlan: SubscriptionPlanEntity;
    let trialCreated = false;

    if (existingTrial) {
      trialPlan = existingTrial;
    } else {
      const [insertedTrial] = await tx
        .insert(subscriptionPlans)
        .values({
          code: 'FREE_TRIAL',
          name: 'Configured Trial Plan',
          description: 'Time-limited trial plan provisioned for newly created organizations',
          currency: cfg.currency,
          priceMonthlyCents: 0,
          priceYearlyCents: 0,
          trialDays: cfg.trialDays,
          defaultEntitlements: cfg.trialEntitlements,
          limits: {},
          isActive: true,
          isDefaultTrial: true,
          isPublic: true,
        })
        .returning();
      trialPlan = insertedTrial;
      trialCreated = true;
    }

    return {
      currency: cfg.currency,
      trialDays: cfg.trialDays,
      legacyPlan: {
        id: legacyPlan.id,
        code: legacyPlan.code,
        created: legacyCreated,
      },
      trialPlan: {
        id: trialPlan.id,
        code: trialPlan.code,
        created: trialCreated,
      },
    };
  });
}

if (require.main === module) {
  seedSubscriptionPlans(process.env)
    .then((result) => {
      logger.info(
        `[SeedSubscriptionPlans] Completed (currency=${result.currency}, trialDays=${result.trialDays}, legacy=${result.legacyPlan.created ? 'CREATED' : 'EXISTS'}, trial=${result.trialPlan.created ? 'CREATED' : 'EXISTS'})`
      );
      console.log(JSON.stringify(result, null, 2));
    })
    .catch((err) => {
      logger.error(`[SeedSubscriptionPlans] Failed: ${err?.message || 'Unknown error'}`);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}
