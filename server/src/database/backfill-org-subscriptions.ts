import crypto from 'node:crypto';
import { eq, and, inArray, sql } from 'drizzle-orm';
import { db, pool } from './db';
import { config } from '../config';
import {
  organizations,
  subscriptionPlans,
  organizationSubscriptions,
  organizationEntitlements,
  SUPPORTED_ENTITLEMENT_CATALOG,
  LEGACY_ACTIVE_ENTITLEMENTS,
} from './schema';
import { logger } from '../common/utils/logger';

export interface BackfillTargetIdentity {
  nodeEnv: string;
  host: string;
  port: string;
  database: string;
  schema: string;
}

export interface BackfillOrgDetail {
  organizationId: string;
  organizationName: string;
  status: 'PROCESSED' | 'SKIPPED' | 'FAILED';
  createdSubscriptionId?: string;
  createdEntitlementCount: number;
  reason?: string;
}

export interface BackfillSubscriptionsResult {
  dryRun: boolean;
  batchId: string;
  target: BackfillTargetIdentity;
  processedCount: number;
  skippedCount: number;
  failedCount: number;
  createdSubscriptionIds: string[];
  createdEntitlementIds: string[];
  organizations: BackfillOrgDetail[];
}

const LEGACY_ENABLED_SET = new Set(
  LEGACY_ACTIVE_ENTITLEMENTS.map((e) => `${e.productKey}:${e.moduleKey}`)
);

async function getNonSensitiveTargetIdentity(): Promise<BackfillTargetIdentity> {
  const parsed = new URL(config.database.url);
  const res = await pool.query(`
    SELECT current_database() AS db, current_schema() AS schema
  `);
  return {
    nodeEnv: config.app.env,
    host: parsed.hostname,
    port: parsed.port || '5432',
    database: res.rows[0]?.db || parsed.pathname.replace(/^\//, ''),
    schema: res.rows[0]?.schema || 'public',
  };
}

/**
 * Safe idempotent existing-organization backfill for Phase 1C.1.
 * - Defaults to `dryRun: true` unless `{ dryRun: false }` / `--execute` is passed.
 * - Never permitted against `NODE_ENV === 'production'`.
 * - Assigns `LEGACY_ACTIVE` (`status: 'ACTIVE'`, zero new trial) and materializes missing rows
 *   from the 7-pair entitlement catalog without overwriting `MANUAL_OVERRIDE` or `ADDON` rows.
 */
export async function backfillOrganizationSubscriptions(
  options: { dryRun?: boolean; batchId?: string; organizationIds?: string[] } = {}
): Promise<BackfillSubscriptionsResult> {
  const dryRun = options.dryRun !== false;
  const target = await getNonSensitiveTargetIdentity();

  if (!dryRun && target.nodeEnv === 'production') {
    throw new Error(
      'Refusing to execute backfill in NODE_ENV=production from Phase 1C.1 development CLI.'
    );
  }

  const batchId =
    options.batchId ||
    `batch_p1c1_${new Date().toISOString().replace(/[:.]/g, '-')}_${crypto.randomBytes(4).toString('hex')}`;

  const [legacyPlan] = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.code, 'LEGACY_ACTIVE'))
    .limit(1);

  if (!legacyPlan || !legacyPlan.isActive) {
    throw new Error(
      'Required plan "LEGACY_ACTIVE" is missing or inactive. Run plan seeding before executing backfill.'
    );
  }

  const allOrgs =
    options.organizationIds && options.organizationIds.length > 0
      ? await db
          .select({
            id: organizations.id,
            name: organizations.name,
            createdAt: organizations.createdAt,
          })
          .from(organizations)
          .where(inArray(organizations.id, options.organizationIds))
      : await db
          .select({
            id: organizations.id,
            name: organizations.name,
            createdAt: organizations.createdAt,
          })
          .from(organizations);

  const createdSubscriptionIds: string[] = [];
  const createdEntitlementIds: string[] = [];
  const orgDetails: BackfillOrgDetail[] = [];

  for (const org of allOrgs) {
    if (dryRun) {
      const [currentSub] = await db
        .select({ id: organizationSubscriptions.id })
        .from(organizationSubscriptions)
        .where(
          and(
            eq(organizationSubscriptions.organizationId, org.id),
            eq(organizationSubscriptions.isCurrent, true)
          )
        )
        .limit(1);

      const existingEnts = await db
        .select({
          productKey: organizationEntitlements.productKey,
          moduleKey: organizationEntitlements.moduleKey,
        })
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, org.id));

      const existingKeys = new Set(existingEnts.map((e) => `${e.productKey}:${e.moduleKey}`));
      const missingEntCount = SUPPORTED_ENTITLEMENT_CATALOG.filter(
        (pair) => !existingKeys.has(`${pair.productKey}:${pair.moduleKey}`)
      ).length;

      if (currentSub && missingEntCount === 0) {
        orgDetails.push({
          organizationId: org.id,
          organizationName: org.name,
          status: 'SKIPPED',
          createdEntitlementCount: 0,
          reason: 'Already has current subscription and all 7 entitlement rows',
        });
      } else {
        orgDetails.push({
          organizationId: org.id,
          organizationName: org.name,
          status: 'PROCESSED',
          createdEntitlementCount: missingEntCount,
          reason: !currentSub
            ? `Would assign LEGACY_ACTIVE and insert ${missingEntCount} missing entitlement row(s)`
            : `Would insert ${missingEntCount} missing entitlement row(s)`,
        });
      }
      continue;
    }

    try {
      const outcome = await db.transaction(async (tx) => {
        // Lock the organization row & advisory key to prevent concurrent backfill races
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${`backfill_org_sub:${org.id}`}))`
        );
        await tx.execute(sql`SELECT id FROM organizations WHERE id = ${org.id} FOR UPDATE`);

        const [currentSub] = await tx
          .select({ id: organizationSubscriptions.id })
          .from(organizationSubscriptions)
          .where(
            and(
              eq(organizationSubscriptions.organizationId, org.id),
              eq(organizationSubscriptions.isCurrent, true)
            )
          )
          .limit(1);

        let insertedSubId: string | undefined;

        if (!currentSub) {
          const [insertedSub] = await tx
            .insert(organizationSubscriptions)
            .values({
              organizationId: org.id,
              planId: legacyPlan.id,
              planCodeSnapshot: legacyPlan.code,
              planNameSnapshot: legacyPlan.name,
              billingCycle: 'LEGACY',
              currencySnapshot: legacyPlan.currency,
              priceCentsSnapshot: 0,
              trialDaysSnapshot: 0,
              entitlementsSnapshot: legacyPlan.defaultEntitlements,
              status: 'ACTIVE',
              isCurrent: true,
              cancelAtPeriodEnd: false,
              currentPeriodStart: org.createdAt,
              currentPeriodEnd: null,
              backfillBatchId: batchId,
            })
            .onConflictDoNothing()
            .returning({ id: organizationSubscriptions.id });

          insertedSubId = insertedSub?.id;
        }

        // Insert missing catalog entitlement rows without altering MANUAL_OVERRIDE or ADDON rows
        const entitlementValues = SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
          organizationId: org.id,
          productKey: pair.productKey,
          moduleKey: pair.moduleKey,
          isEnabled: LEGACY_ENABLED_SET.has(`${pair.productKey}:${pair.moduleKey}`),
          source: 'PLAN' as const,
          backfillBatchId: batchId,
        }));

        const insertedEnts = await tx
          .insert(organizationEntitlements)
          .values(entitlementValues)
          .onConflictDoNothing({
            target: [
              organizationEntitlements.organizationId,
              organizationEntitlements.productKey,
              organizationEntitlements.moduleKey,
            ],
          })
          .returning({ id: organizationEntitlements.id });

        return {
          insertedSubId,
          insertedEntIds: insertedEnts.map((e) => e.id),
        };
      });

      if (!outcome.insertedSubId && outcome.insertedEntIds.length === 0) {
        orgDetails.push({
          organizationId: org.id,
          organizationName: org.name,
          status: 'SKIPPED',
          createdEntitlementCount: 0,
          reason: 'No changes required (already backfilled)',
        });
      } else {
        if (outcome.insertedSubId) {
          createdSubscriptionIds.push(outcome.insertedSubId);
        }
        createdEntitlementIds.push(...outcome.insertedEntIds);
        orgDetails.push({
          organizationId: org.id,
          organizationName: org.name,
          status: 'PROCESSED',
          createdSubscriptionId: outcome.insertedSubId,
          createdEntitlementCount: outcome.insertedEntIds.length,
        });
      }
    } catch (err: any) {
      orgDetails.push({
        organizationId: org.id,
        organizationName: org.name,
        status: 'FAILED',
        createdEntitlementCount: 0,
        reason: err?.message || 'Backfill transaction failed',
      });
    }
  }

  return {
    dryRun,
    batchId,
    target,
    processedCount: orgDetails.filter((d) => d.status === 'PROCESSED').length,
    skippedCount: orgDetails.filter((d) => d.status === 'SKIPPED').length,
    failedCount: orgDetails.filter((d) => d.status === 'FAILED').length,
    createdSubscriptionIds,
    createdEntitlementIds,
    organizations: orgDetails,
  };
}

if (require.main === module) {
  const execute = process.argv.includes('--execute');
  backfillOrganizationSubscriptions({ dryRun: !execute })
    .then((report) => {
      logger.info(
        `[BackfillOrgSubscriptions] Mode=${report.dryRun ? 'DRY_RUN' : 'EXECUTE'} | Batch=${report.batchId} | Target=${report.target.nodeEnv}@${report.target.host}:${report.target.port}/${report.target.database}.${report.target.schema} | Processed=${report.processedCount} | Skipped=${report.skippedCount} | Failed=${report.failedCount}`
      );
      console.log(JSON.stringify(report, null, 2));
      if (report.failedCount > 0) {
        process.exitCode = 1;
      }
    })
    .catch((err) => {
      logger.error(`[BackfillOrgSubscriptions] Failed: ${err?.message || 'Unknown error'}`);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}
