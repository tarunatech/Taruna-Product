import { eq } from 'drizzle-orm';
import { db } from '../../database/db';
import {
  organizations,
  subscriptionPlans,
  organizationEntitlements,
  organizationSubscriptions,
  SUPPORTED_ENTITLEMENT_CATALOG,
  supportedCurrencyAllowlist,
  entitlementSourceEnum,
  isValidProductModulePair,
  EntitlementPair,
  OrganizationSubscriptionEntity,
  OrganizationEntitlementEntity,
} from '../../database/schema';
import { StandardErrorCode } from '../contracts/api/api.types';
import { SubscriptionIntegrityError } from '../../common/errors/HttpErrors';

export type DrizzleReadExecutor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const VALID_CURRENCY_SET = new Set<string>(supportedCurrencyAllowlist);
const VALID_ENTITLEMENT_SOURCE_SET = new Set<string>(entitlementSourceEnum);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type EffectiveSubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUSPENDED'
  | 'MISSING'
  | 'INVALID';

export interface EvaluateSubscriptionOptions {
  now?: Date;
  requiredModule?: {
    productKey: string;
    moduleKey: string;
  };
  executor?: DrizzleReadExecutor;
}

export interface SubscriptionEvaluationResult {
  allowed: boolean;
  organizationId: string;
  effectiveStatus: EffectiveSubscriptionStatus;
  statusCode: 200 | 403 | 500;
  errorCode?: StandardErrorCode;
  clientMessage?: string;
  diagnosticReason?: string;
  subscription?: OrganizationSubscriptionEntity;
  entitlements?: OrganizationEntitlementEntity[];
  isEntitlementEnabled?: (productKey: string, moduleKey: string) => boolean;
}

export function toEntitlementPairKey(
  pair: Pick<EntitlementPair, 'productKey' | 'moduleKey'>
): string {
  return `${pair.productKey}:${pair.moduleKey}`;
}

export function parseAndValidateEntitlementPairs(raw: unknown, contextLabel: string): Set<string> {
  if (!Array.isArray(raw)) {
    throw new SubscriptionIntegrityError(
      `Integrity error: ${contextLabel} is malformed (expected array).`
    );
  }

  const keys = new Set<string>();
  for (const item of raw) {
    const productKey =
      item && typeof item === 'object' ? String((item as Record<string, unknown>).productKey ?? '') : '';
    const moduleKey =
      item && typeof item === 'object' ? String((item as Record<string, unknown>).moduleKey ?? '') : '';

    if (!isValidProductModulePair(productKey, moduleKey)) {
      throw new SubscriptionIntegrityError(
        `Integrity error: ${contextLabel} contains invalid product/module entitlement "${productKey}:${moduleKey}".`
      );
    }
    keys.add(`${productKey}:${moduleKey}`);
  }

  return keys;
}

/**
 * Validates all lifecycle, currency, numeric, period, and cancellation invariants on a current
 * persisted subscription row. Does not consult `.env` defaults.
 */
export function assertSubscriptionLifecycleConsistency(
  sub: OrganizationSubscriptionEntity,
  organizationId: string
): void {
  if (!VALID_CURRENCY_SET.has(sub.currencySnapshot)) {
    throw new SubscriptionIntegrityError(
      `Integrity error: subscription ${sub.id} has invalid currency_snapshot "${sub.currencySnapshot}".`
    );
  }

  if (sub.priceCentsSnapshot < 0 || sub.trialDaysSnapshot < 0) {
    throw new SubscriptionIntegrityError(
      `Integrity error: subscription ${sub.id} has negative price or trial_days snapshot.`
    );
  }

  if (
    sub.currentPeriodStart &&
    sub.currentPeriodEnd &&
    sub.currentPeriodEnd < sub.currentPeriodStart
  ) {
    throw new SubscriptionIntegrityError(
      `Integrity error: subscription ${sub.id} has invalid period bounds.`
    );
  }

  if (sub.trialStartsAt && sub.trialEndsAt && sub.trialEndsAt < sub.trialStartsAt) {
    throw new SubscriptionIntegrityError(
      `Integrity error: subscription ${sub.id} has trial_ends_at before trial_starts_at.`
    );
  }

  if (sub.supersededAt !== null) {
    throw new SubscriptionIntegrityError(
      `Integrity error: current subscription ${sub.id} has non-null superseded_at.`
    );
  }

  const isExplicitPerpetualLegacy =
    sub.billingCycle === 'LEGACY' && sub.planCodeSnapshot === 'LEGACY_ACTIVE';

  if (sub.status === 'TRIALING') {
    if (
      sub.billingCycle !== 'TRIAL' ||
      !sub.trialStartsAt ||
      !sub.trialEndsAt ||
      sub.trialDaysSnapshot < 1 ||
      sub.suspendedAt !== null ||
      sub.preSuspensionStatus !== null ||
      sub.endedAt !== null
    ) {
      throw new SubscriptionIntegrityError(
        `Integrity error: TRIALING subscription ${sub.id} has inconsistent lifecycle fields for organization ${organizationId}.`
      );
    }
  } else if (sub.status === 'ACTIVE') {
    if (
      sub.billingCycle === 'TRIAL' ||
      sub.suspendedAt !== null ||
      sub.preSuspensionStatus !== null ||
      sub.endedAt !== null
    ) {
      throw new SubscriptionIntegrityError(
        `Integrity error: ACTIVE subscription ${sub.id} has inconsistent lifecycle fields for organization ${organizationId}.`
      );
    }

    if (!isExplicitPerpetualLegacy && (!sub.currentPeriodStart || !sub.currentPeriodEnd)) {
      throw new SubscriptionIntegrityError(
        `Integrity error: non-perpetual ACTIVE subscription ${sub.id} (${sub.planCodeSnapshot}/${sub.billingCycle}) is missing billing period bounds.`
      );
    }
  } else if (sub.status === 'SUSPENDED') {
    if (
      (sub.preSuspensionStatus !== 'TRIALING' && sub.preSuspensionStatus !== 'ACTIVE') ||
      sub.endedAt !== null
    ) {
      throw new SubscriptionIntegrityError(
        `Integrity error: SUSPENDED subscription ${sub.id} has inconsistent lifecycle fields for organization ${organizationId}.`
      );
    }
  }

  if (
    sub.cancelAtPeriodEnd &&
    !sub.cancellationEffectiveAt &&
    !sub.currentPeriodEnd &&
    !sub.trialEndsAt
  ) {
    throw new SubscriptionIntegrityError(
      `Integrity error: subscription ${sub.id} has cancel_at_period_end=true without cancellation_effective_at or period end.`
    );
  }
}

/**
 * Strictly read-only verifier for an existing organization's subscription history and 7-pair
 * entitlement catalog, anchored to its persisted subscription snapshot and source semantics.
 */
export async function verifyPersistedOrganizationSubscriptionState(
  organizationId: string,
  existingSubs: OrganizationSubscriptionEntity[],
  executor: DrizzleReadExecutor = db
): Promise<{
  subscription: OrganizationSubscriptionEntity;
  entitlements: OrganizationEntitlementEntity[];
  entitlementsByPair: Map<string, OrganizationEntitlementEntity>;
}> {
  const currentSubs = existingSubs.filter((s) => s.isCurrent);
  if (currentSubs.length !== 1) {
    throw new SubscriptionIntegrityError(
      `Integrity error: organization ${organizationId} has ${currentSubs.length} current subscription(s) across ${existingSubs.length} historical record(s); expected exactly 1.`
    );
  }

  for (const historicalSub of existingSubs) {
    if (!historicalSub.isCurrent && (!historicalSub.supersededAt || !historicalSub.endedAt)) {
      throw new SubscriptionIntegrityError(
        `Integrity error: historical subscription ${historicalSub.id} is missing superseded_at or ended_at.`
      );
    }
  }

  const currentSub = currentSubs[0];

  const [referencedPlan] = await executor
    .select({
      id: subscriptionPlans.id,
      code: subscriptionPlans.code,
    })
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.id, currentSub.planId))
    .limit(1);

  if (!referencedPlan) {
    throw new SubscriptionIntegrityError(
      `Integrity error: current subscription ${currentSub.id} references missing plan ${currentSub.planId}.`
    );
  }

  if (referencedPlan.code !== currentSub.planCodeSnapshot) {
    throw new SubscriptionIntegrityError(
      `Integrity error: subscription ${currentSub.id} snapshot plan code (${currentSub.planCodeSnapshot}) does not match referenced plan (${referencedPlan.code}).`
    );
  }

  assertSubscriptionLifecycleConsistency(currentSub, organizationId);

  const snapshotEnabledKeys = parseAndValidateEntitlementPairs(
    currentSub.entitlementsSnapshot,
    `subscription ${currentSub.id} entitlements_snapshot`
  );
  if (snapshotEnabledKeys.size === 0) {
    throw new SubscriptionIntegrityError(
      `Integrity error: subscription ${currentSub.id} has an empty entitlements_snapshot.`
    );
  }

  const existingEnts = await executor
    .select()
    .from(organizationEntitlements)
    .where(eq(organizationEntitlements.organizationId, organizationId));

  const entByPair = new Map<string, OrganizationEntitlementEntity>();
  for (const ent of existingEnts) {
    if (!isValidProductModulePair(ent.productKey, ent.moduleKey)) {
      throw new SubscriptionIntegrityError(
        `Integrity error: organization ${organizationId} has invalid entitlement pair ${ent.productKey}:${ent.moduleKey}.`
      );
    }
    if (!VALID_ENTITLEMENT_SOURCE_SET.has(ent.source)) {
      throw new SubscriptionIntegrityError(
        `Integrity error: organization ${organizationId} has invalid entitlement source "${ent.source}".`
      );
    }
    const key = toEntitlementPairKey(ent);
    if (entByPair.has(key)) {
      throw new SubscriptionIntegrityError(
        `Integrity error: organization ${organizationId} has duplicate entitlement pair ${key}.`
      );
    }
    entByPair.set(key, ent);
  }

  const missingPairs = SUPPORTED_ENTITLEMENT_CATALOG.filter(
    (pair) => !entByPair.has(toEntitlementPairKey(pair))
  );
  if (
    missingPairs.length > 0 ||
    existingEnts.length !== SUPPORTED_ENTITLEMENT_CATALOG.length
  ) {
    throw new SubscriptionIntegrityError(
      `Integrity error: organization ${organizationId} has incomplete entitlement coverage (${existingEnts.length}/${SUPPORTED_ENTITLEMENT_CATALOG.length}).`
    );
  }

  const expectedBaseSource = currentSub.billingCycle === 'TRIAL' ? 'TRIAL' : 'PLAN';

  for (const pair of SUPPORTED_ENTITLEMENT_CATALOG) {
    const key = toEntitlementPairKey(pair);
    const ent = entByPair.get(key)!;

    // MANUAL_OVERRIDE and ADDON rows intentionally supersede base subscription snapshot defaults
    if (ent.source === 'MANUAL_OVERRIDE' || ent.source === 'ADDON') {
      continue;
    }

    if (ent.source !== expectedBaseSource) {
      throw new SubscriptionIntegrityError(
        `Integrity error: entitlement "${key}" has source "${ent.source}", expected "${expectedBaseSource}" for billingCycle "${currentSub.billingCycle}".`
      );
    }

    const expectedEnabled = snapshotEnabledKeys.has(key);
    if (ent.isEnabled !== expectedEnabled) {
      throw new SubscriptionIntegrityError(
        `Integrity error: entitlement "${key}" (source=${ent.source}, isEnabled=${ent.isEnabled}) contradicts subscription ${currentSub.id} snapshot (expected isEnabled=${expectedEnabled}).`
      );
    }
  }

  return {
    subscription: currentSub,
    entitlements: existingEnts,
    entitlementsByPair: entByPair,
  };
}

export type EffectiveSubscriptionStatusDecision =
  | { allowed: true; effectiveStatus: 'TRIALING' | 'ACTIVE' }
  | {
      allowed: false;
      effectiveStatus: 'EXPIRED' | 'CANCELLED' | 'SUSPENDED';
      errorCode: StandardErrorCode;
      clientMessage: string;
    };

export function evaluateEffectiveSubscriptionStatus(
  sub: OrganizationSubscriptionEntity,
  nowMs: number
): EffectiveSubscriptionStatusDecision {
  if (sub.status === 'SUSPENDED') {
    return {
      allowed: false,
      effectiveStatus: 'SUSPENDED',
      errorCode: StandardErrorCode.SUBSCRIPTION_SUSPENDED,
      clientMessage: 'Organization subscription is currently suspended.',
    };
  }

  if (sub.status === 'CANCELLED') {
    return {
      allowed: false,
      effectiveStatus: 'CANCELLED',
      errorCode: StandardErrorCode.SUBSCRIPTION_CANCELLED,
      clientMessage: 'Organization subscription has been cancelled.',
    };
  }

  if (sub.status === 'EXPIRED') {
    return {
      allowed: false,
      effectiveStatus: 'EXPIRED',
      errorCode: StandardErrorCode.SUBSCRIPTION_EXPIRED,
      clientMessage: 'Organization subscription has expired.',
    };
  }

  if (sub.status === 'TRIALING') {
    const trialEndsAt = sub.trialEndsAt!;
    const cancelAtMs =
      sub.cancelAtPeriodEnd && sub.cancellationEffectiveAt
        ? sub.cancellationEffectiveAt.getTime()
        : null;

    if (
      cancelAtMs !== null &&
      nowMs >= cancelAtMs &&
      cancelAtMs <= trialEndsAt.getTime()
    ) {
      return {
        allowed: false,
        effectiveStatus: 'CANCELLED',
        errorCode: StandardErrorCode.SUBSCRIPTION_CANCELLED,
        clientMessage: 'Organization trial subscription has been cancelled.',
      };
    }

    if (nowMs >= trialEndsAt.getTime()) {
      return {
        allowed: false,
        effectiveStatus: 'EXPIRED',
        errorCode: StandardErrorCode.SUBSCRIPTION_EXPIRED,
        clientMessage: 'Organization trial period has expired.',
      };
    }

    return { allowed: true, effectiveStatus: 'TRIALING' };
  }

  // status === 'ACTIVE'
  const periodEndMs = sub.currentPeriodEnd ? sub.currentPeriodEnd.getTime() : null;
  const cancelAtMs =
    sub.cancelAtPeriodEnd && sub.cancellationEffectiveAt
      ? sub.cancellationEffectiveAt.getTime()
      : null;

  if (
    cancelAtMs !== null &&
    nowMs >= cancelAtMs &&
    (periodEndMs === null || cancelAtMs <= periodEndMs)
  ) {
    return {
      allowed: false,
      effectiveStatus: 'CANCELLED',
      errorCode: StandardErrorCode.SUBSCRIPTION_CANCELLED,
      clientMessage: 'Organization subscription has been cancelled.',
    };
  }

  if (periodEndMs !== null && nowMs >= periodEndMs) {
    return {
      allowed: false,
      effectiveStatus: 'EXPIRED',
      errorCode: StandardErrorCode.SUBSCRIPTION_EXPIRED,
      clientMessage: 'Organization billing period has expired.',
    };
  }

  return { allowed: true, effectiveStatus: 'ACTIVE' };
}

/**
 * Evaluates an organization's effective subscription state and canonical module entitlements in a
 * strictly read-only manner without updating database rows or consulting `.env` trial defaults.
 */
export async function evaluateOrganizationSubscription(
  organizationId: string,
  options: EvaluateSubscriptionOptions = {}
): Promise<SubscriptionEvaluationResult> {
  const executor = options.executor ?? db;
  const now = options.now ? new Date(options.now.getTime()) : new Date();
  const nowMs = now.getTime();

  if (options.requiredModule) {
    const { productKey, moduleKey } = options.requiredModule;
    if (!isValidProductModulePair(productKey, moduleKey)) {
      return {
        allowed: false,
        organizationId,
        effectiveStatus: 'INVALID',
        statusCode: 403,
        errorCode: StandardErrorCode.MODULE_NOT_ENTITLED,
        clientMessage: 'Access denied: requested module is not a supported platform module.',
        diagnosticReason: `Unknown product/module pair "${productKey}:${moduleKey}"`,
      };
    }
  }

  if (!organizationId || !UUID_REGEX.test(organizationId)) {
    return {
      allowed: false,
      organizationId: organizationId || '',
      effectiveStatus: 'MISSING',
      statusCode: 403,
      errorCode: StandardErrorCode.ORGANIZATION_ACCESS_DENIED,
      clientMessage: 'Valid organization context is required.',
    };
  }

  const [org] = await executor
    .select({
      id: organizations.id,
      status: organizations.status,
    })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

  if (!org) {
    return {
      allowed: false,
      organizationId,
      effectiveStatus: 'MISSING',
      statusCode: 403,
      errorCode: StandardErrorCode.ORGANIZATION_ACCESS_DENIED,
      clientMessage: 'Organization does not exist.',
    };
  }

  if (org.status !== 'ACTIVE') {
    return {
      allowed: false,
      organizationId,
      effectiveStatus: 'SUSPENDED',
      statusCode: 403,
      errorCode: StandardErrorCode.ORGANIZATION_SUSPENDED,
      clientMessage: 'Organization is currently suspended.',
    };
  }

  const existingSubs = await executor
    .select()
    .from(organizationSubscriptions)
    .where(eq(organizationSubscriptions.organizationId, organizationId));

  if (existingSubs.length === 0) {
    return {
      allowed: false,
      organizationId,
      effectiveStatus: 'MISSING',
      statusCode: 403,
      errorCode: StandardErrorCode.SUBSCRIPTION_REQUIRED,
      clientMessage: 'An active subscription or trial is required for this organization.',
    };
  }

  let verified: {
    subscription: OrganizationSubscriptionEntity;
    entitlements: OrganizationEntitlementEntity[];
    entitlementsByPair: Map<string, OrganizationEntitlementEntity>;
  };

  try {
    verified = await verifyPersistedOrganizationSubscriptionState(
      organizationId,
      existingSubs,
      executor
    );
  } catch (err: any) {
    return {
      allowed: false,
      organizationId,
      effectiveStatus: 'INVALID',
      statusCode: 500,
      errorCode: StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR,
      clientMessage: 'Organization subscription state failed integrity verification.',
      diagnosticReason: err?.message || 'Subscription state integrity check failed.',
    };
  }

  const statusDecision = evaluateEffectiveSubscriptionStatus(verified.subscription, nowMs);
  const isEntitlementEnabled = (productKey: string, moduleKey: string): boolean => {
    if (!isValidProductModulePair(productKey, moduleKey)) return false;
    const row = verified.entitlementsByPair.get(`${productKey}:${moduleKey}`);
    return Boolean(row && row.isEnabled);
  };

  if (!statusDecision.allowed) {
    return {
      allowed: false,
      organizationId,
      effectiveStatus: statusDecision.effectiveStatus,
      statusCode: 403,
      errorCode: statusDecision.errorCode,
      clientMessage: statusDecision.clientMessage,
      subscription: verified.subscription,
      entitlements: verified.entitlements,
      isEntitlementEnabled,
    };
  }

  if (options.requiredModule) {
    const { productKey, moduleKey } = options.requiredModule;
    if (!isEntitlementEnabled(productKey, moduleKey)) {
      return {
        allowed: false,
        organizationId,
        effectiveStatus: statusDecision.effectiveStatus,
        statusCode: 403,
        errorCode: StandardErrorCode.MODULE_NOT_ENTITLED,
        clientMessage: `Your current subscription does not include access to module "${moduleKey}".`,
        subscription: verified.subscription,
        entitlements: verified.entitlements,
        isEntitlementEnabled,
      };
    }
  }

  return {
    allowed: true,
    organizationId,
    effectiveStatus: statusDecision.effectiveStatus,
    statusCode: 200,
    subscription: verified.subscription,
    entitlements: verified.entitlements,
    isEntitlementEnabled,
  };
}
