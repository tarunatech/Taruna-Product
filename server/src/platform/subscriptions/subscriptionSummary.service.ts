import { count, desc, eq } from 'drizzle-orm';
import { db } from '../../database/db';
import {
  EnforcementResolutionOptions,
  resolveSubscriptionEnforcementEnabled,
} from '../../config/subscriptionConfig';
import {
  organizations,
  organizationSubscriptions,
  SUPPORTED_ENTITLEMENT_CATALOG,
  BillingCycle,
  EntitlementSource,
  ModuleKey,
  ProductKey,
  SubscriptionStatus,
} from '../../database/schema';
import {
  DrizzleReadExecutor,
  EffectiveSubscriptionStatus,
  evaluateEffectiveSubscriptionStatus,
  evaluateOrganizationSubscription,
  toEntitlementPairKey,
  verifyPersistedOrganizationSubscriptionState,
} from './subscriptionEvaluator.service';
import { StandardErrorCode } from '../contracts/api/api.types';
import {
  BadRequestError,
  NotFoundError,
  SubscriptionIntegrityError,
} from '../../common/errors/HttpErrors';
import { logger } from '../../common/utils/logger';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface SubscriptionSummaryOptions extends EnforcementResolutionOptions {
  /** Override for deterministic time-boundary tests; defaults to current wall clock. */
  now?: Date;
  /** Optional Drizzle executor (e.g. db or read transaction). */
  executor?: DrizzleReadExecutor;
}

export interface OrganizationEntitlementSummaryDto {
  productKey: ProductKey;
  moduleKey: ModuleKey;
  isEnabled: boolean;
  /** Persisted entitlement source when backed by a subscription, or null when no subscription exists. */
  source: EntitlementSource | null;
}

export interface MemberModuleEntitlementDto {
  productKey: ProductKey;
  moduleKey: ModuleKey;
  isEnabled: boolean;
  isAccessible: boolean;
}

export interface MemberWorkspaceEntitlementsDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: EffectiveSubscriptionStatus;
  modules: MemberModuleEntitlementDto[];
}

export interface OrganizationSubscriptionDetailSummaryDto {
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
  priceCents: number;
  status: SubscriptionStatus;
  effectiveStatus: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'SUSPENDED';
  cancelAtPeriodEnd: boolean;
  trialStartsAt: Date | null;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancellationRequestedAt: Date | null;
  cancellationEffectiveAt: Date | null;
  daysRemaining: number | null;
}

export type RecoveryEffectiveState =
  | 'TRIALING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUBSCRIPTION_SUSPENDED'
  | 'ORGANIZATION_SUSPENDED'
  | 'MISSING';

export interface OrganizationSubscriptionRecoveryDto {
  effectiveState: RecoveryEffectiveState;
  canAccessWorkspace: boolean;
  blockCode: StandardErrorCode | null;
  summaryMessage: string;
  nextSteps: string[];
  reason: string | null;
  requiresPlatformAdminSupport: boolean;
  isLegacyActive: boolean;
  isTrialing: boolean;
  isScheduledForCancellation: boolean;
}

export interface OrganizationSubscriptionSummaryDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: string;
  };
  enforcementEnabled: boolean;
  effectiveStatus: EffectiveSubscriptionStatus;
  subscription: OrganizationSubscriptionDetailSummaryDto | null;
  entitlements: OrganizationEntitlementSummaryDto[];
  recovery: OrganizationSubscriptionRecoveryDto;
}

export interface TenantSubscriptionHistoryItemDto {
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
  priceCents: number;
  status: SubscriptionStatus;
  isCurrent: boolean;
  cancelAtPeriodEnd: boolean;
  trialStartsAt: Date | null;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancellationRequestedAt: Date | null;
  cancellationEffectiveAt: Date | null;
  createdAt: Date;
}

export interface TenantSubscriptionHistoryOptions {
  page?: number;
  limit?: number;
  executor?: DrizzleReadExecutor;
}

export interface TenantSubscriptionHistoryResultDto {
  items: TenantSubscriptionHistoryItemDto[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function computeDaysRemaining(endDate: Date | null, nowMs: number): number | null {
  if (!endDate) {
    return null;
  }
  const diffMs = endDate.getTime() - nowMs;
  if (diffMs <= 0) {
    return 0;
  }
  return Math.ceil(diffMs / MS_PER_DAY);
}

function buildDisabledCanonicalEntitlements(): OrganizationEntitlementSummaryDto[] {
  return SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
    productKey: pair.productKey,
    moduleKey: pair.moduleKey,
    isEnabled: false,
    source: null,
  }));
}

function buildRecoveryDto(params: {
  orgSuspended: boolean;
  hasSubscription: boolean;
  effectiveSubStatus?: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'SUSPENDED';
  billingCycle?: BillingCycle;
  clientMessage?: string;
  isLegacyActive: boolean;
  isTrialing: boolean;
  isScheduledForCancellation: boolean;
}): OrganizationSubscriptionRecoveryDto {
  const {
    orgSuspended,
    hasSubscription,
    effectiveSubStatus,
    billingCycle,
    clientMessage,
    isLegacyActive,
    isTrialing,
    isScheduledForCancellation,
  } = params;

  if (orgSuspended) {
    return {
      effectiveState: 'ORGANIZATION_SUSPENDED',
      canAccessWorkspace: false,
      blockCode: StandardErrorCode.ORGANIZATION_SUSPENDED,
      summaryMessage: 'This organization is currently suspended and workspace access is disabled.',
      nextSteps: [
        'Contact your platform administrator or platform support to review and reactivate this organization.',
        hasSubscription
          ? 'Your underlying subscription details remain visible below while organization access is suspended.'
          : 'Once the organization is reactivated, ensure an active subscription or trial plan is assigned.',
      ],
      reason: 'Organization is currently suspended.',
      requiresPlatformAdminSupport: true,
      isLegacyActive,
      isTrialing,
      isScheduledForCancellation,
    };
  }

  if (!hasSubscription) {
    return {
      effectiveState: 'MISSING',
      canAccessWorkspace: false,
      blockCode: StandardErrorCode.SUBSCRIPTION_REQUIRED,
      summaryMessage: 'No active subscription or trial is linked to this organization.',
      nextSteps: [
        'Contact platform support or your billing administrator to provision an active subscription or trial plan.',
        'Workspace modules remain disabled until an active subscription is established.',
      ],
      reason: 'An active subscription or trial is required for this organization.',
      requiresPlatformAdminSupport: true,
      isLegacyActive: false,
      isTrialing: false,
      isScheduledForCancellation: false,
    };
  }

  if (effectiveSubStatus === 'SUSPENDED') {
    return {
      effectiveState: 'SUBSCRIPTION_SUSPENDED',
      canAccessWorkspace: false,
      blockCode: StandardErrorCode.SUBSCRIPTION_SUSPENDED,
      summaryMessage:
        'Your organization subscription is currently suspended and workspace access is paused.',
      nextSteps: [
        'Contact your platform administrator or billing support to resolve the subscription suspension.',
        'Review your plan and module details below before requesting reactivation.',
      ],
      reason: clientMessage || 'Organization subscription is currently suspended.',
      requiresPlatformAdminSupport: true,
      isLegacyActive,
      isTrialing: false,
      isScheduledForCancellation: false,
    };
  }

  if (effectiveSubStatus === 'EXPIRED') {
    return {
      effectiveState: 'EXPIRED',
      canAccessWorkspace: false,
      blockCode: StandardErrorCode.SUBSCRIPTION_EXPIRED,
      summaryMessage:
        billingCycle === 'TRIAL'
          ? 'Your free trial has expired and workspace access requires an active subscription.'
          : 'Your organization subscription has expired and workspace access requires renewal.',
      nextSteps: [
        'Renew or select an active subscription plan with billing support to restore workspace access.',
        'Your organization data and configuration remain preserved while the subscription is expired.',
      ],
      reason: clientMessage || 'Organization subscription has expired.',
      requiresPlatformAdminSupport: false,
      isLegacyActive,
      isTrialing: false,
      isScheduledForCancellation: false,
    };
  }

  if (effectiveSubStatus === 'CANCELLED') {
    return {
      effectiveState: 'CANCELLED',
      canAccessWorkspace: false,
      blockCode: StandardErrorCode.SUBSCRIPTION_CANCELLED,
      summaryMessage:
        'Your organization subscription has been cancelled and workspace access is inactive.',
      nextSteps: [
        'Start a new subscription or contact billing support to reactivate workspace access.',
        'Review your prior plan and entitlement summary below for reference.',
      ],
      reason: clientMessage || 'Organization subscription has been cancelled.',
      requiresPlatformAdminSupport: false,
      isLegacyActive,
      isTrialing: false,
      isScheduledForCancellation: false,
    };
  }

  if (isScheduledForCancellation) {
    return {
      effectiveState: effectiveSubStatus === 'TRIALING' ? 'TRIALING' : 'ACTIVE',
      canAccessWorkspace: true,
      blockCode: null,
      summaryMessage:
        'Your subscription is active, with cancellation scheduled for the end of the current period.',
      nextSteps: [
        'Workspace modules remain available until the scheduled cancellation date.',
        'Contact billing support if you want to keep your subscription active beyond the scheduled end date.',
      ],
      reason: null,
      requiresPlatformAdminSupport: false,
      isLegacyActive,
      isTrialing,
      isScheduledForCancellation: true,
    };
  }

  if (effectiveSubStatus === 'TRIALING') {
    return {
      effectiveState: 'TRIALING',
      canAccessWorkspace: true,
      blockCode: null,
      summaryMessage: 'Your free trial is active and entitled workspace modules are available.',
      nextSteps: [
        'Monitor your remaining trial days and review active modules below.',
        'Select an ongoing plan before the trial ends to avoid workspace interruption.',
      ],
      reason: null,
      requiresPlatformAdminSupport: false,
      isLegacyActive: false,
      isTrialing: true,
      isScheduledForCancellation: false,
    };
  }

  return {
    effectiveState: 'ACTIVE',
    canAccessWorkspace: true,
    blockCode: null,
    summaryMessage: isLegacyActive
      ? 'Your legacy organization subscription is active and workspace access is enabled.'
      : 'Your organization subscription is active and workspace access is enabled.',
    nextSteps: ['No action required; all entitled workspace modules are currently active.'],
    reason: null,
    requiresPlatformAdminSupport: false,
    isLegacyActive,
    isTrialing: false,
    isScheduledForCancellation: false,
  };
}

/**
 * Produces a strictly read-only, sanitized Tenant Owner subscription and entitlement summary
 * without mutating subscription rows, writing audit records, or leaking internal diagnostics.
 */
export async function getOrganizationSubscriptionSummary(
  organizationId: string,
  options: SubscriptionSummaryOptions = {}
): Promise<OrganizationSubscriptionSummaryDto> {
  if (!organizationId || !UUID_REGEX.test(organizationId)) {
    throw new BadRequestError('Valid organization ID is required');
  }

  const executor = options.executor ?? db;
  const now = options.now ? new Date(options.now.getTime()) : new Date();
  const nowMs = now.getTime();
  const enforcementEnabled = resolveSubscriptionEnforcementEnabled(options);

  const [org] = await executor
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      status: organizations.status,
    })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

  if (!org) {
    throw new NotFoundError('Organization not found');
  }

  const orgSuspended = org.status !== 'ACTIVE';

  const existingSubs = await executor
    .select()
    .from(organizationSubscriptions)
    .where(eq(organizationSubscriptions.organizationId, organizationId));

  if (existingSubs.length === 0) {
    return {
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        status: org.status,
      },
      enforcementEnabled,
      effectiveStatus: orgSuspended ? 'SUSPENDED' : 'MISSING',
      subscription: null,
      entitlements: buildDisabledCanonicalEntitlements(),
      recovery: buildRecoveryDto({
        orgSuspended,
        hasSubscription: false,
        isLegacyActive: false,
        isTrialing: false,
        isScheduledForCancellation: false,
      }),
    };
  }

  let verified: Awaited<ReturnType<typeof verifyPersistedOrganizationSubscriptionState>>;
  try {
    verified = await verifyPersistedOrganizationSubscriptionState(
      organizationId,
      existingSubs,
      executor
    );
  } catch (err: any) {
    logger.error('[SubscriptionSummaryService] Subscription integrity failure detected', {
      organizationId,
      reason: err?.message || 'Subscription state integrity verification failed',
    });
    throw new SubscriptionIntegrityError(
      'Organization subscription state failed integrity verification.'
    );
  }

  const sub = verified.subscription;
  const statusDecision = evaluateEffectiveSubscriptionStatus(sub, nowMs);

  const entitlements: OrganizationEntitlementSummaryDto[] = SUPPORTED_ENTITLEMENT_CATALOG.map(
    (pair) => {
      const row = verified.entitlementsByPair.get(toEntitlementPairKey(pair))!;
      return {
        productKey: row.productKey,
        moduleKey: row.moduleKey,
        isEnabled: row.isEnabled,
        source: row.source,
      };
    }
  );

  const isLegacyActive =
    sub.billingCycle === 'LEGACY' && sub.planCodeSnapshot === 'LEGACY_ACTIVE';
  const isTrialing = statusDecision.effectiveStatus === 'TRIALING';
  const isScheduledForCancellation = Boolean(sub.cancelAtPeriodEnd && statusDecision.allowed);

  const periodBoundary =
    sub.billingCycle === 'TRIAL' ? sub.trialEndsAt : sub.currentPeriodEnd;
  const daysRemaining = statusDecision.allowed
    ? computeDaysRemaining(periodBoundary, nowMs)
    : periodBoundary
      ? 0
      : null;

  return {
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      status: org.status,
    },
    enforcementEnabled,
    effectiveStatus: orgSuspended ? 'SUSPENDED' : statusDecision.effectiveStatus,
    subscription: {
      planCode: sub.planCodeSnapshot,
      planName: sub.planNameSnapshot,
      billingCycle: sub.billingCycle,
      currency: sub.currencySnapshot,
      priceCents: sub.priceCentsSnapshot,
      status: sub.status,
      effectiveStatus: statusDecision.effectiveStatus,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      trialStartsAt: sub.trialStartsAt,
      trialEndsAt: sub.trialEndsAt,
      currentPeriodStart: sub.currentPeriodStart,
      currentPeriodEnd: sub.currentPeriodEnd,
      cancellationRequestedAt: sub.cancellationRequestedAt,
      cancellationEffectiveAt: sub.cancellationEffectiveAt,
      daysRemaining,
    },
    entitlements,
    recovery: buildRecoveryDto({
      orgSuspended,
      hasSubscription: true,
      effectiveSubStatus: statusDecision.effectiveStatus,
      billingCycle: sub.billingCycle,
      clientMessage: !statusDecision.allowed ? statusDecision.clientMessage : undefined,
      isLegacyActive,
      isTrialing,
      isScheduledForCancellation,
    }),
  };
}

/**
 * Strictly read-only, paginated, sanitized Tenant Owner subscription history reader.
 * Uses persisted subscription snapshot fields (`planCodeSnapshot`, `planNameSnapshot`,
 * `currencySnapshot`, `priceCentsSnapshot`) without exposing internal IDs or admin metadata.
 */
export async function getOrganizationSubscriptionHistory(
  organizationId: string,
  options: TenantSubscriptionHistoryOptions = {}
): Promise<TenantSubscriptionHistoryResultDto> {
  if (!organizationId || !UUID_REGEX.test(organizationId)) {
    throw new BadRequestError('Valid organization ID is required');
  }

  const page = Math.max(1, Number(options.page ?? 1));
  const limit = Math.min(50, Math.max(1, Number(options.limit ?? 10)));
  const offset = (page - 1) * limit;
  const executor = options.executor ?? db;

  const [org] = await executor
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

  if (!org) {
    throw new NotFoundError('Organization not found');
  }

  const [countRow] = await executor
    .select({ total: count() })
    .from(organizationSubscriptions)
    .where(eq(organizationSubscriptions.organizationId, organizationId));

  const rows = await executor
    .select({
      planCode: organizationSubscriptions.planCodeSnapshot,
      planName: organizationSubscriptions.planNameSnapshot,
      billingCycle: organizationSubscriptions.billingCycle,
      currency: organizationSubscriptions.currencySnapshot,
      priceCents: organizationSubscriptions.priceCentsSnapshot,
      status: organizationSubscriptions.status,
      isCurrent: organizationSubscriptions.isCurrent,
      cancelAtPeriodEnd: organizationSubscriptions.cancelAtPeriodEnd,
      trialStartsAt: organizationSubscriptions.trialStartsAt,
      trialEndsAt: organizationSubscriptions.trialEndsAt,
      currentPeriodStart: organizationSubscriptions.currentPeriodStart,
      currentPeriodEnd: organizationSubscriptions.currentPeriodEnd,
      cancellationRequestedAt: organizationSubscriptions.cancellationRequestedAt,
      cancellationEffectiveAt: organizationSubscriptions.cancellationEffectiveAt,
      createdAt: organizationSubscriptions.createdAt,
    })
    .from(organizationSubscriptions)
    .where(eq(organizationSubscriptions.organizationId, organizationId))
    .orderBy(
      desc(organizationSubscriptions.isCurrent),
      desc(organizationSubscriptions.createdAt),
      desc(organizationSubscriptions.id)
    )
    .limit(limit)
    .offset(offset);

  const total = Number(countRow?.total || 0);

  return {
    items: rows.map((row) => ({
      planCode: row.planCode,
      planName: row.planName,
      billingCycle: row.billingCycle,
      currency: row.currency,
      priceCents: row.priceCents,
      status: row.status,
      isCurrent: row.isCurrent,
      cancelAtPeriodEnd: row.cancelAtPeriodEnd,
      trialStartsAt: row.trialStartsAt,
      trialEndsAt: row.trialEndsAt,
      currentPeriodStart: row.currentPeriodStart,
      currentPeriodEnd: row.currentPeriodEnd,
      cancellationRequestedAt: row.cancellationRequestedAt,
      cancellationEffectiveAt: row.cancellationEffectiveAt,
      createdAt: row.createdAt,
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Strictly read-only, non-Owner safe member entitlement metadata resolver.
 * Reuses `evaluateOrganizationSubscription` and `resolveSubscriptionEnforcementEnabled`
 * without exposing billing, pricing, plan names, dates, or diagnostic internals.
 */
export async function getMemberWorkspaceEntitlements(
  organizationId: string,
  options: SubscriptionSummaryOptions = {}
): Promise<MemberWorkspaceEntitlementsDto> {
  if (!organizationId || !UUID_REGEX.test(organizationId)) {
    throw new BadRequestError('Valid organization ID is required');
  }

  const executor = options.executor ?? db;
  const now = options.now ? new Date(options.now.getTime()) : new Date();
  const enforcementEnabled = resolveSubscriptionEnforcementEnabled(options);

  const evaluation = await evaluateOrganizationSubscription(organizationId, {
    now,
    executor,
  });

  if (evaluation.errorCode === StandardErrorCode.ORGANIZATION_ACCESS_DENIED) {
    throw new NotFoundError('Organization not found');
  }

  if (evaluation.errorCode === StandardErrorCode.ORGANIZATION_SUSPENDED) {
    return {
      organizationId,
      enforcementEnabled,
      workspaceAccessible: false,
      effectiveStatus: 'SUSPENDED',
      modules: SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
        productKey: pair.productKey,
        moduleKey: pair.moduleKey,
        isEnabled: false,
        isAccessible: false,
      })),
    };
  }

  if (evaluation.effectiveStatus === 'INVALID') {
    logger.error('[SubscriptionSummaryService] Member workspace entitlement integrity failure', {
      organizationId,
      code: evaluation.errorCode,
      reason: evaluation.diagnosticReason,
    });

    if (enforcementEnabled) {
      throw new SubscriptionIntegrityError(
        'Organization subscription state failed integrity verification.'
      );
    }

    return {
      organizationId,
      enforcementEnabled: false,
      workspaceAccessible: true,
      effectiveStatus: 'INVALID',
      modules: SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
        productKey: pair.productKey,
        moduleKey: pair.moduleKey,
        isEnabled: false,
        isAccessible: true,
      })),
    };
  }

  const workspaceAccessible = enforcementEnabled ? evaluation.allowed : true;

  const modules: MemberModuleEntitlementDto[] = SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => {
    const isEnabled = evaluation.isEntitlementEnabled
      ? evaluation.isEntitlementEnabled(pair.productKey, pair.moduleKey)
      : false;
    const isAccessible = enforcementEnabled ? evaluation.allowed && isEnabled : true;

    return {
      productKey: pair.productKey,
      moduleKey: pair.moduleKey,
      isEnabled,
      isAccessible,
    };
  });

  return {
    organizationId,
    enforcementEnabled,
    workspaceAccessible,
    effectiveStatus: evaluation.effectiveStatus,
    modules,
  };
}
