import { pool } from './db';
import { config } from '../config';
import {
  validateSubscriptionConfig,
  SubscriptionConfigInput,
} from '../config/subscriptionConfig';
import { SUPPORTED_ENTITLEMENT_CATALOG } from './schema';
import { logger } from '../common/utils/logger';

export interface CoverageFailure {
  check: string;
  count: number;
  details: string;
}

export interface CoverageVerificationReport {
  ok: boolean;
  target: {
    nodeEnv: string;
    host: string;
    port: string;
    database: string;
    schema: string;
  };
  metrics: {
    totalOrganizations: number;
    orgsMissingCurrentSubscription: number;
    orgsMissingEntitlementRows: number;
    duplicateCurrentSubscriptions: number;
    duplicateEntitlementRows: number;
    invalidPlanReferences: number;
    invalidEntitlementPairs: number;
    hasLegacyPlan: boolean;
    hasDefaultTrialPlan: boolean;
  };
  failures: CoverageFailure[];
}

/**
 * Read-only Phase 1C.1 integrity and backfill coverage verifier.
 * Performs zero database writes and fails cleanly when any coverage or invariant check fails.
 */
export async function verifySubscriptionCoverage(
  envSource: SubscriptionConfigInput = process.env
): Promise<CoverageVerificationReport> {
  const failures: CoverageFailure[] = [];

  // 1. Validate required configuration strictly
  let validatedConfig: ReturnType<typeof validateSubscriptionConfig> | null = null;
  try {
    validatedConfig = validateSubscriptionConfig(envSource);
  } catch (err: any) {
    failures.push({
      check: 'CONFIGURATION_VALIDITY',
      count: 1,
      details: err?.message || 'Subscription configuration validation failed',
    });
  }

  const parsedUrl = new URL(config.database.url);
  const metaRes = await pool.query(`SELECT current_database() AS db, current_schema() AS schema`);
  const target = {
    nodeEnv: config.app.env,
    host: parsedUrl.hostname,
    port: parsedUrl.port || '5432',
    database: metaRes.rows[0]?.db || parsedUrl.pathname.replace(/^\//, ''),
    schema: metaRes.rows[0]?.schema || 'public',
  };

  // 2. Plan catalog consistency
  const plansRes = await pool.query(`
    SELECT id, code, currency, trial_days, default_entitlements, is_active, is_default_trial, is_public,
           price_monthly_cents, price_yearly_cents
    FROM subscription_plans
  `);

  if (validatedConfig) {
    const activePlansWithUnsupportedCurrency = plansRes.rows.filter(
      (p) => p.is_active === true && !validatedConfig!.supportedCurrencies.includes(p.currency)
    );
    if (activePlansWithUnsupportedCurrency.length > 0) {
      failures.push({
        check: 'PLAN_CATALOG_CURRENCY_CONSISTENCY',
        count: activePlansWithUnsupportedCurrency.length,
        details: `Active plan(s) use currency outside SUBSCRIPTION_SUPPORTED_CURRENCIES (${validatedConfig.supportedCurrencies.join(', ')}): ${activePlansWithUnsupportedCurrency
          .map((p) => `${p.code}:${p.currency}`)
          .join(', ')}.`,
      });
    }
  }

  const legacyPlan = plansRes.rows.find((p) => p.code === 'LEGACY_ACTIVE');
  const defaultTrialPlans = plansRes.rows.filter((p) => p.is_default_trial === true);
  const trialPlan = plansRes.rows.find((p) => p.code === 'FREE_TRIAL');

  const hasLegacyPlan = Boolean(legacyPlan && legacyPlan.is_active === true);
  const hasDefaultTrialPlan = Boolean(
    trialPlan && trialPlan.is_active === true && trialPlan.is_default_trial === true
  );

  if (!hasLegacyPlan) {
    failures.push({
      check: 'PLAN_CATALOG_LEGACY_ACTIVE',
      count: 1,
      details: 'Required LEGACY_ACTIVE plan is missing or inactive.',
    });
  } else if (
    validatedConfig &&
    legacyPlan &&
    (legacyPlan.currency !== validatedConfig.currency ||
      legacyPlan.price_monthly_cents !== 0 ||
      legacyPlan.price_yearly_cents !== 0 ||
      legacyPlan.trial_days !== 0 ||
      legacyPlan.is_public !== false ||
      legacyPlan.is_default_trial !== false)
  ) {
    failures.push({
      check: 'PLAN_CATALOG_LEGACY_CONSISTENCY',
      count: 1,
      details: 'LEGACY_ACTIVE plan configuration does not match expected invariants.',
    });
  }

  if (defaultTrialPlans.length !== 1 || !hasDefaultTrialPlan) {
    failures.push({
      check: 'PLAN_CATALOG_FREE_TRIAL',
      count: 1,
      details: `Expected exactly one active FREE_TRIAL default trial plan (found ${defaultTrialPlans.length} default trial plans).`,
    });
  } else if (
    validatedConfig &&
    trialPlan &&
    (trialPlan.currency !== validatedConfig.currency ||
      trialPlan.trial_days !== validatedConfig.trialDays ||
      trialPlan.price_monthly_cents !== 0 ||
      trialPlan.price_yearly_cents !== 0)
  ) {
    failures.push({
      check: 'PLAN_CATALOG_TRIAL_CONSISTENCY',
      count: 1,
      details: 'FREE_TRIAL plan currency/duration/pricing does not match validated configuration.',
    });
  }

  // 3. Organization coverage & constraint integrity checks
  const validPairsSql = SUPPORTED_ENTITLEMENT_CATALOG.map(
    (p) => `('${p.productKey}', '${p.moduleKey}')`
  ).join(', ');

  const integrityRes = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM organizations) AS total_orgs,
      (SELECT count(*)::int
       FROM organizations o
       WHERE NOT EXISTS (
         SELECT 1 FROM organization_subscriptions s
         WHERE s.organization_id = o.id AND s.is_current = true
       )) AS orgs_missing_current_sub,
      (SELECT count(*)::int FROM (
         SELECT o.id
         FROM organizations o
         LEFT JOIN organization_entitlements e ON e.organization_id = o.id
         GROUP BY o.id
         HAVING count(e.id) < ${SUPPORTED_ENTITLEMENT_CATALOG.length}
      ) incomplete) AS orgs_missing_entitlements,
      (SELECT count(*)::int FROM (
         SELECT organization_id
         FROM organization_subscriptions
         WHERE is_current = true
         GROUP BY organization_id
         HAVING count(*) > 1
      ) dup_subs) AS dup_current_subs,
      (SELECT count(*)::int FROM (
         SELECT organization_id, product_key, module_key
         FROM organization_entitlements
         GROUP BY organization_id, product_key, module_key
         HAVING count(*) > 1
      ) dup_ents) AS dup_entitlements,
      (SELECT count(*)::int
       FROM organization_subscriptions s
       LEFT JOIN subscription_plans p ON p.id = s.plan_id
       WHERE p.id IS NULL) AS invalid_plan_refs,
      (SELECT count(*)::int
       FROM organization_entitlements e
       WHERE (e.product_key, e.module_key) NOT IN (${validPairsSql})) AS invalid_ent_pairs
  `);

  const row = integrityRes.rows[0];
  const metrics = {
    totalOrganizations: Number(row.total_orgs),
    orgsMissingCurrentSubscription: Number(row.orgs_missing_current_sub),
    orgsMissingEntitlementRows: Number(row.orgs_missing_entitlements),
    duplicateCurrentSubscriptions: Number(row.dup_current_subs),
    duplicateEntitlementRows: Number(row.dup_entitlements),
    invalidPlanReferences: Number(row.invalid_plan_refs),
    invalidEntitlementPairs: Number(row.invalid_ent_pairs),
    hasLegacyPlan,
    hasDefaultTrialPlan,
  };

  if (metrics.orgsMissingCurrentSubscription > 0) {
    failures.push({
      check: 'ORGS_MISSING_CURRENT_SUBSCRIPTION',
      count: metrics.orgsMissingCurrentSubscription,
      details: `${metrics.orgsMissingCurrentSubscription} organization(s) have no current subscription.`,
    });
  }
  if (metrics.orgsMissingEntitlementRows > 0) {
    failures.push({
      check: 'ORGS_MISSING_ENTITLEMENT_ROWS',
      count: metrics.orgsMissingEntitlementRows,
      details: `${metrics.orgsMissingEntitlementRows} organization(s) have fewer than ${SUPPORTED_ENTITLEMENT_CATALOG.length} entitlement rows.`,
    });
  }
  if (metrics.duplicateCurrentSubscriptions > 0) {
    failures.push({
      check: 'DUPLICATE_CURRENT_SUBSCRIPTIONS',
      count: metrics.duplicateCurrentSubscriptions,
      details: `${metrics.duplicateCurrentSubscriptions} organization(s) have multiple current subscriptions.`,
    });
  }
  if (metrics.duplicateEntitlementRows > 0) {
    failures.push({
      check: 'DUPLICATE_ENTITLEMENT_ROWS',
      count: metrics.duplicateEntitlementRows,
      details: `${metrics.duplicateEntitlementRows} duplicate organization/product/module row(s) detected.`,
    });
  }
  if (metrics.invalidPlanReferences > 0) {
    failures.push({
      check: 'INVALID_PLAN_REFERENCES',
      count: metrics.invalidPlanReferences,
      details: `${metrics.invalidPlanReferences} subscription(s) reference missing plans.`,
    });
  }
  if (metrics.invalidEntitlementPairs > 0) {
    failures.push({
      check: 'INVALID_ENTITLEMENT_PAIRS',
      count: metrics.invalidEntitlementPairs,
      details: `${metrics.invalidEntitlementPairs} invalid product/module entitlement row(s) found.`,
    });
  }

  return {
    ok: failures.length === 0,
    target,
    metrics,
    failures,
  };
}

if (require.main === module) {
  verifySubscriptionCoverage(process.env)
    .then((report) => {
      if (report.ok) {
        logger.info(
          `[VerifySubscriptionCoverage] PASS | Orgs=${report.metrics.totalOrganizations} | Target=${report.target.nodeEnv}@${report.target.host}:${report.target.port}/${report.target.database}`
        );
      } else {
        logger.error(
          `[VerifySubscriptionCoverage] FAIL (${report.failures.length} check(s) failed)`
        );
        process.exitCode = 1;
      }
      console.log(JSON.stringify(report, null, 2));
    })
    .catch((err) => {
      logger.error(`[VerifySubscriptionCoverage] Error: ${err?.message || 'Unknown error'}`);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}
