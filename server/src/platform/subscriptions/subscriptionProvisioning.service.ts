import { eq, sql } from 'drizzle-orm';
import { db } from '../../database/db';
import {
  organizations,
  users,
  subscriptionPlans,
  organizationSubscriptions,
  organizationEntitlements,
  platformAuditLogs,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
  entitlementSourceEnum,
  isValidProductModulePair,
  OrganizationSubscriptionEntity,
  OrganizationEntitlementEntity,
} from '../../database/schema';
import {
  validateSubscriptionConfig,
  SubscriptionConfigInput,
  ValidatedSubscriptionConfig,
} from '../../config/subscriptionConfig';
import {
  BadRequestError,
  InternalServerError,
  NotFoundError,
} from '../../common/errors/HttpErrors';
import { EntitlementPair } from '../../database/schema/subscription/subscriptionPlans';
import {
  parseAndValidateEntitlementPairs,
  toEntitlementPairKey,
  verifyPersistedOrganizationSubscriptionState,
} from './subscriptionEvaluator.service';

export { verifyPersistedOrganizationSubscriptionState as verifyExistingOrganizationSubscriptionState };

export type DrizzleTxExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface ProvisionTrialHooks {
  /** Test/diagnostic hook invoked inside `tx` immediately before `organization_subscriptions` insert. */
  beforeSubscriptionInsert?: (tx: DrizzleTxExecutor) => Promise<void> | void;
  /** Test/diagnostic hook invoked inside `tx` immediately after `organization_subscriptions` insert and before entitlement inserts. */
  beforeEntitlementsInsert?: (
    tx: DrizzleTxExecutor,
    subscription: OrganizationSubscriptionEntity
  ) => Promise<void> | void;
}

export interface ProvisionTrialOptions {
  envSource?: SubscriptionConfigInput;
  now?: Date;
  hooks?: ProvisionTrialHooks;
  selectedEntitlements?: EntitlementPair[];
}

export interface ProvisionTrialResult {
  created: boolean;
  subscription: OrganizationSubscriptionEntity;
  entitlements: OrganizationEntitlementEntity[];
}

interface LockedFreeTrialPlanRow {
  id: string;
  code: string;
  name: string;
  currency: string;
  price_monthly_cents: number;
  price_yearly_cents: number;
  trial_days: number;
  default_entitlements: unknown;
  is_active: boolean;
  is_default_trial: boolean;
}

const VALID_ENTITLEMENT_SOURCE_SET = new Set<string>(entitlementSourceEnum);

function assertPlanMatchesValidatedConfig(
  plan: LockedFreeTrialPlanRow,
  cfg: ValidatedSubscriptionConfig
): void {
  if (!plan.is_active || !plan.is_default_trial) {
    throw new InternalServerError(
      'FREE_TRIAL plan is inactive or not marked as the default trial plan.'
    );
  }

  if (plan.currency !== cfg.currency || !cfg.supportedCurrencies.includes(plan.currency as any)) {
    throw new InternalServerError(
      `FREE_TRIAL plan currency (${plan.currency}) contradicts validated SUBSCRIPTION_CURRENCY (${cfg.currency}).`
    );
  }

  if (Number(plan.trial_days) !== cfg.trialDays) {
    throw new InternalServerError(
      `FREE_TRIAL plan trial_days (${plan.trial_days}) contradicts validated SUBSCRIPTION_TRIAL_DAYS (${cfg.trialDays}).`
    );
  }

  if (Number(plan.price_monthly_cents) < 0) {
    throw new InternalServerError('FREE_TRIAL plan has an invalid negative price_monthly_cents.');
  }

  const planKeys = parseAndValidateEntitlementPairs(
    plan.default_entitlements,
    'Seeded FREE_TRIAL plan default_entitlements'
  );
  const configKeys = new Set(cfg.trialEntitlements.map(toEntitlementPairKey));

  if (
    planKeys.size === 0 ||
    planKeys.size !== configKeys.size ||
    Array.from(configKeys).some((key) => !planKeys.has(key))
  ) {
    throw new InternalServerError(
      'FREE_TRIAL plan default_entitlements contradicts validated SUBSCRIPTION_TRIAL_MODULES configuration.'
    );
  }
}

/**
 * Atomically provisions the initial `FREE_TRIAL` subscription, all seven canonical
 * entitlement rows, and atomic tenant + global audit log entries for a new organization
 * within the caller's active Drizzle transaction (`tx`).
 */
export async function provisionOrganizationTrialSubscription(
  organizationId: string,
  actorUserId: string,
  tx: DrizzleTxExecutor,
  options: ProvisionTrialOptions = {}
): Promise<ProvisionTrialResult> {
  // 1. Fail-closed explicit configuration check before any writes
  let cfg: ValidatedSubscriptionConfig;
  try {
    cfg = validateSubscriptionConfig(options.envSource ?? process.env);
  } catch (err: any) {
    throw new InternalServerError(
      `Subscription configuration error: ${err?.message || 'Invalid subscription configuration.'}`
    );
  }

  // 2. Transaction-scoped advisory lock + FOR UPDATE on the organization row.
  // Serializes concurrent provisioning attempts before any subscription row exists
  // so neither transaction triggers an aborting unique-index failure.
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext(${`org_sub_provision:${organizationId}`}))`
  );

  const lockedOrgRes = await tx.execute(
    sql`SELECT id FROM organizations WHERE id = ${organizationId} FOR UPDATE`
  );
  if (!lockedOrgRes.rows || lockedOrgRes.rows.length === 0) {
    throw new NotFoundError(`Cannot provision subscription: organization ${organizationId} not found.`);
  }

  // 3. Idempotency & integrity verification if subscription history already exists
  const existingSubs = await tx
    .select()
    .from(organizationSubscriptions)
    .where(eq(organizationSubscriptions.organizationId, organizationId));

  if (existingSubs.length > 0) {
    const verified = await verifyPersistedOrganizationSubscriptionState(
      organizationId,
      existingSubs,
      tx
    );
    return {
      created: false,
      subscription: verified.subscription,
      entitlements: verified.entitlements,
    };
  }

  // 4. Resolve actor user from DB inside tx (required for real audit attribution)
  const [actorUser] = await tx
    .select({
      id: users.id,
      email: users.email,
      platformRole: users.platformRole,
    })
    .from(users)
    .where(eq(users.id, actorUserId))
    .limit(1);

  if (!actorUser) {
    throw new InternalServerError(
      `Cannot provision subscription: creator user ${actorUserId} does not exist.`
    );
  }

  // 5. Retrieve active default FREE_TRIAL plan with FOR SHARE lock against concurrent deactivation
  const lockedPlanRes = await tx.execute(sql`
    SELECT id, code, name, currency, price_monthly_cents, price_yearly_cents,
           trial_days, default_entitlements, is_active, is_default_trial
    FROM subscription_plans
    WHERE code = 'FREE_TRIAL'
    FOR SHARE
  `);

  const trialPlan = lockedPlanRes.rows[0] as unknown as LockedFreeTrialPlanRow | undefined;
  if (!trialPlan) {
    throw new InternalServerError(
      'Cannot provision trial subscription: required plan "FREE_TRIAL" is missing.'
    );
  }

  assertPlanMatchesValidatedConfig(trialPlan, cfg);

  // 6. Resolve effective initial trial entitlements (explicit onboarding selection or full configured trial catalog)
  let effectiveTrialEntitlements: EntitlementPair[] = cfg.trialEntitlements;
  if (options.selectedEntitlements !== undefined) {
    if (options.selectedEntitlements.length === 0) {
      throw new BadRequestError('At least one module must be selected for workspace provisioning.');
    }

    const selectedKeys = new Set<string>();
    for (const pair of options.selectedEntitlements) {
      if (!isValidProductModulePair(pair.productKey, pair.moduleKey)) {
        throw new BadRequestError(
          `Invalid module selection "${pair.productKey}:${pair.moduleKey}".`
        );
      }
      selectedKeys.add(toEntitlementPairKey(pair));
    }

    effectiveTrialEntitlements = SUPPORTED_ENTITLEMENT_CATALOG.filter((pair) =>
      selectedKeys.has(toEntitlementPairKey(pair))
    ).map((pair) => ({
      productKey: pair.productKey,
      moduleKey: pair.moduleKey,
    }));
  }

  // 7. Create initial TRIALING subscription with single captured timestamp
  const now = options.now ? new Date(options.now.getTime()) : new Date();
  const trialEndsAt = new Date(now.getTime() + cfg.trialDays * 24 * 60 * 60 * 1000);
  const priceCentsSnapshot = Number(trialPlan.price_monthly_cents);

  if (options.hooks?.beforeSubscriptionInsert) {
    await options.hooks.beforeSubscriptionInsert(tx);
  }

  const [createdSub] = await tx
    .insert(organizationSubscriptions)
    .values({
      organizationId,
      planId: trialPlan.id,
      planCodeSnapshot: trialPlan.code,
      planNameSnapshot: trialPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: trialPlan.currency,
      priceCentsSnapshot,
      trialDaysSnapshot: cfg.trialDays,
      entitlementsSnapshot: effectiveTrialEntitlements.map((pair) => ({
        productKey: pair.productKey,
        moduleKey: pair.moduleKey,
      })),
      status: 'TRIALING',
      preSuspensionStatus: null,
      isCurrent: true,
      cancelAtPeriodEnd: false,
      trialStartsAt: now,
      trialEndsAt,
      currentPeriodStart: now,
      currentPeriodEnd: trialEndsAt,
      createdByUserId: actorUser.id,
    })
    .returning();

  if (!createdSub) {
    throw new InternalServerError(
      `Failed to insert initial FREE_TRIAL subscription for organization ${organizationId}.`
    );
  }

  if (options.hooks?.beforeEntitlementsInsert) {
    await options.hooks.beforeEntitlementsInsert(tx, createdSub);
  }

  // 8. Materialize all 7 canonical entitlement pairs without overwriting MANUAL_OVERRIDE or ADDON
  const enabledTrialKeys = new Set(effectiveTrialEntitlements.map(toEntitlementPairKey));
  const entitlementValues = SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
    organizationId,
    productKey: pair.productKey,
    moduleKey: pair.moduleKey,
    isEnabled: enabledTrialKeys.has(toEntitlementPairKey(pair)),
    source: 'TRIAL' as const,
    updatedByUserId: actorUser.id,
  }));

  await tx
    .insert(organizationEntitlements)
    .values(entitlementValues)
    .onConflictDoNothing({
      target: [
        organizationEntitlements.organizationId,
        organizationEntitlements.productKey,
        organizationEntitlements.moduleKey,
      ],
    });

  // 8. Verify final persisted subscription and all 7 entitlement rows inside tx
  const finalEnts = await tx
    .select()
    .from(organizationEntitlements)
    .where(eq(organizationEntitlements.organizationId, organizationId));

  const entMap = new Map<string, OrganizationEntitlementEntity>();
  for (const ent of finalEnts) {
    if (!isValidProductModulePair(ent.productKey, ent.moduleKey)) {
      throw new InternalServerError(
        `Integrity error: organization ${organizationId} has invalid entitlement pair ${ent.productKey}:${ent.moduleKey}.`
      );
    }
    if (!VALID_ENTITLEMENT_SOURCE_SET.has(ent.source)) {
      throw new InternalServerError(
        `Integrity error: organization ${organizationId} has invalid entitlement source "${ent.source}".`
      );
    }
    const key = toEntitlementPairKey(ent);
    if (entMap.has(key)) {
      throw new InternalServerError(
        `Integrity error: organization ${organizationId} has duplicate entitlement pair ${key}.`
      );
    }
    entMap.set(key, ent);
  }

  for (const pair of SUPPORTED_ENTITLEMENT_CATALOG) {
    const key = toEntitlementPairKey(pair);
    const persisted = entMap.get(key);
    if (!persisted) {
      throw new InternalServerError(
        `Integrity error: missing expected entitlement row "${key}" after provisioning.`
      );
    }

    const expectedEnabled = enabledTrialKeys.has(key);
    const isPreservedOverride =
      persisted.source === 'MANUAL_OVERRIDE' || persisted.source === 'ADDON';

    if (!isPreservedOverride) {
      if (persisted.source !== 'TRIAL' || persisted.isEnabled !== expectedEnabled) {
        throw new InternalServerError(
          `Integrity error: entitlement "${key}" state (source=${persisted.source}, isEnabled=${persisted.isEnabled}) contradicts trial config.`
        );
      }
    }
  }

  if (finalEnts.length !== SUPPORTED_ENTITLEMENT_CATALOG.length) {
    throw new InternalServerError(
      `Integrity error: expected ${SUPPORTED_ENTITLEMENT_CATALOG.length} entitlement rows for organization ${organizationId}, found ${finalEnts.length}.`
    );
  }

  const finalSubs = await tx
    .select()
    .from(organizationSubscriptions)
    .where(eq(organizationSubscriptions.organizationId, organizationId));

  const activeCurrent = finalSubs.filter((s) => s.isCurrent);
  if (activeCurrent.length !== 1 || activeCurrent[0].id !== createdSub.id) {
    throw new InternalServerError(
      `Integrity error: expected exactly one current subscription (${createdSub.id}) for organization ${organizationId}.`
    );
  }

  // 9. Write tenant & global audit records atomically within the same transaction
  const auditSnapshot = {
    organizationId,
    subscriptionId: createdSub.id,
    planId: trialPlan.id,
    planCode: trialPlan.code,
    planName: trialPlan.name,
    status: createdSub.status,
    billingCycle: createdSub.billingCycle,
    currency: createdSub.currencySnapshot,
    priceCents: createdSub.priceCentsSnapshot,
    trialDays: createdSub.trialDaysSnapshot,
    trialStartsAt: now.toISOString(),
    trialEndsAt: trialEndsAt.toISOString(),
    enabledTrialModules: effectiveTrialEntitlements,
    selectedModulesProvided: Boolean(options.selectedEntitlements?.length),
    entitlementsCount: finalEnts.length,
  };

  await tx.insert(platformAuditLogs).values({
    organizationId,
    actorUserId: actorUser.id,
    action: 'CREATE',
    module: 'subscription',
    entityType: 'SUBSCRIPTION',
    entityId: createdSub.id,
    newValues: auditSnapshot,
  });

  await tx.insert(platformGlobalAuditLogs).values({
    actorUserId: actorUser.id,
    actorEmailSnapshot: actorUser.email,
    actorPlatformRole: actorUser.platformRole,
    action: 'SUBSCRIPTION_TRIAL_PROVISIONED',
    targetType: 'SUBSCRIPTION',
    targetId: createdSub.id,
    targetOrganizationId: organizationId,
    reason: 'Automatic trial subscription provisioning on organization creation',
    newValues: auditSnapshot,
  });

  return {
    created: true,
    subscription: createdSub,
    entitlements: finalEnts,
  };
}
