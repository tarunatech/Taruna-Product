import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizations,
  organizationEntitlements,
  organizationSubscriptions,
  subscriptionPlans,
  supportedCurrencyAllowlist,
  SUPPORTED_ENTITLEMENT_CATALOG,
  BillingCycle,
  EntitlementPair,
  OrganizationEntity,
  OrganizationEntitlementEntity,
  OrganizationSubscriptionEntity,
  SubscriptionPlanEntity,
  SubscriptionStatus,
} from '../../../database/schema';
import {
  SubscriptionConfigInput,
  validateSubscriptionConfig,
} from '../../../config/subscriptionConfig';
import {
  ConflictError,
  NotFoundError,
  SubscriptionIntegrityError,
  ValidationError,
} from '../../../common/errors/HttpErrors';
import { logger } from '../../../common/utils/logger';
import { StandardErrorCode } from '../../contracts/api/api.types';
import {
  EffectiveSubscriptionStatus,
  evaluateEffectiveSubscriptionStatus,
  parseAndValidateEntitlementPairs,
  toEntitlementPairKey,
  verifyPersistedOrganizationSubscriptionState,
} from '../../subscriptions/subscriptionEvaluator.service';
import {
  GlobalAuditActorInput,
  GlobalAuditService,
  globalAuditService,
} from './globalAudit.service';

export type AdminLifecycleTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const VALID_CURRENCY_SET = new Set<string>(supportedCurrencyAllowlist);

export interface AdminSubscriptionDetailDto {
  id: string;
  planId: string;
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
  priceCents: number;
  trialDays: number;
  status: SubscriptionStatus;
  effectiveStatus: EffectiveSubscriptionStatus;
  preSuspensionStatus: 'TRIALING' | 'ACTIVE' | null;
  isCurrent: boolean;
  cancelAtPeriodEnd: boolean;
  trialStartsAt: Date | null;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancellationRequestedAt: Date | null;
  cancellationEffectiveAt: Date | null;
  endedAt: Date | null;
  suspendedAt: Date | null;
  supersededAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminOrganizationSubscriptionsResultDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: string;
  };
  integrity: {
    status: 'VALID' | 'MISSING' | 'CORRUPT';
    valid: boolean;
    code: StandardErrorCode | null;
    message: string | null;
  };
  currentSubscription: AdminSubscriptionDetailDto | null;
  effectiveStatus: EffectiveSubscriptionStatus;
  history: AdminSubscriptionDetailDto[];
}

export interface AdminSubscriptionMutationResultDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: string;
  };
  subscription: AdminSubscriptionDetailDto;
}

export interface SubscriptionLifecycleActorContext {
  actor: GlobalAuditActorInput;
  correlationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AssignPlanInput extends SubscriptionLifecycleActorContext {
  organizationId: string;
  planId: string;
  billingCycle: 'MONTHLY' | 'YEARLY' | 'TRIAL';
  startAt?: Date;
  periodEnd?: Date;
  trialDays?: number;
  reason: string;
  now?: Date;
  envSource?: SubscriptionConfigInput;
}

export interface RenewSubscriptionInput extends SubscriptionLifecycleActorContext {
  organizationId: string;
  planId?: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  startAt?: Date;
  periodEnd?: Date;
  reason: string;
  now?: Date;
}

export interface SubscriptionReasonActionInput extends SubscriptionLifecycleActorContext {
  organizationId: string;
  reason: string;
  now?: Date;
}

function addUtcMonths(start: Date, months: number): Date {
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  const day = start.getUTCDate();
  const targetMonthIndex = month + months;
  const lastDayOfTargetMonth = new Date(
    Date.UTC(year, targetMonthIndex + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return new Date(
    Date.UTC(
      year,
      targetMonthIndex,
      clampedDay,
      start.getUTCHours(),
      start.getUTCMinutes(),
      start.getUTCSeconds(),
      start.getUTCMilliseconds()
    )
  );
}

function areEntitlementSetsEqual(a: EntitlementPair[], b: EntitlementPair[]): boolean {
  const setA = new Set(a.map(toEntitlementPairKey));
  const setB = new Set(b.map(toEntitlementPairKey));
  if (setA.size !== setB.size) {
    return false;
  }
  return Array.from(setA).every((k) => setB.has(k));
}

function toSafeSubscriptionDto(
  sub: OrganizationSubscriptionEntity,
  nowMs: number
): AdminSubscriptionDetailDto {
  const effectiveStatus: EffectiveSubscriptionStatus = sub.isCurrent
    ? evaluateEffectiveSubscriptionStatus(sub, nowMs).effectiveStatus
    : sub.status;

  return {
    id: sub.id,
    planId: sub.planId,
    planCode: sub.planCodeSnapshot,
    planName: sub.planNameSnapshot,
    billingCycle: sub.billingCycle,
    currency: sub.currencySnapshot,
    priceCents: sub.priceCentsSnapshot,
    trialDays: sub.trialDaysSnapshot,
    status: sub.status,
    effectiveStatus,
    preSuspensionStatus: sub.preSuspensionStatus,
    isCurrent: sub.isCurrent,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    trialStartsAt: sub.trialStartsAt,
    trialEndsAt: sub.trialEndsAt,
    currentPeriodStart: sub.currentPeriodStart,
    currentPeriodEnd: sub.currentPeriodEnd,
    cancellationRequestedAt: sub.cancellationRequestedAt,
    cancellationEffectiveAt: sub.cancellationEffectiveAt,
    endedAt: sub.endedAt,
    suspendedAt: sub.suspendedAt,
    supersededAt: sub.supersededAt,
    createdAt: sub.createdAt,
    updatedAt: sub.updatedAt,
  };
}

function toSanitizedSubscriptionAuditPayload(
  sub: OrganizationSubscriptionEntity
): Record<string, unknown> {
  return {
    subscriptionId: sub.id,
    planId: sub.planId,
    planCode: sub.planCodeSnapshot,
    planName: sub.planNameSnapshot,
    billingCycle: sub.billingCycle,
    currency: sub.currencySnapshot,
    priceCents: sub.priceCentsSnapshot,
    trialDays: sub.trialDaysSnapshot,
    status: sub.status,
    preSuspensionStatus: sub.preSuspensionStatus,
    isCurrent: sub.isCurrent,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    trialStartsAt: sub.trialStartsAt?.toISOString() ?? null,
    trialEndsAt: sub.trialEndsAt?.toISOString() ?? null,
    currentPeriodStart: sub.currentPeriodStart?.toISOString() ?? null,
    currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
    cancellationRequestedAt: sub.cancellationRequestedAt?.toISOString() ?? null,
    cancellationEffectiveAt: sub.cancellationEffectiveAt?.toISOString() ?? null,
    endedAt: sub.endedAt?.toISOString() ?? null,
    suspendedAt: sub.suspendedAt?.toISOString() ?? null,
    supersededAt: sub.supersededAt?.toISOString() ?? null,
  };
}

export class PlatformSubscriptionAdminService {
  constructor(private auditService: GlobalAuditService = globalAuditService) {}

  async getOrganizationSubscriptions(
    organizationId: string,
    query: { page?: number; limit?: number; now?: Date } = {}
  ): Promise<{
    data: AdminOrganizationSubscriptionsResultDto;
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const nowMs = (query.now ? new Date(query.now.getTime()) : new Date()).getTime();

    const [org] = await db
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

    const allSubs = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, organizationId))
      .orderBy(
        desc(organizationSubscriptions.isCurrent),
        desc(organizationSubscriptions.createdAt),
        desc(organizationSubscriptions.id)
      );

    if (allSubs.length === 0) {
      return {
        data: {
          organization: org,
          integrity: {
            status: 'MISSING',
            valid: false,
            code: StandardErrorCode.SUBSCRIPTION_REQUIRED,
            message: 'No subscription record exists for this organization.',
          },
          currentSubscription: null,
          effectiveStatus: 'MISSING',
          history: [],
        },
        meta: {
          page,
          limit,
          total: 0,
          totalPages: 1,
        },
      };
    }

    try {
      const verified = await verifyPersistedOrganizationSubscriptionState(
        organizationId,
        allSubs
      );
      const currentDto = toSafeSubscriptionDto(verified.subscription, nowMs);
      const total = allSubs.length;
      const offset = (page - 1) * limit;
      const paged = allSubs.slice(offset, offset + limit).map((s) => toSafeSubscriptionDto(s, nowMs));

      return {
        data: {
          organization: org,
          integrity: {
            status: 'VALID',
            valid: true,
            code: null,
            message: null,
          },
          currentSubscription: currentDto,
          effectiveStatus: currentDto.effectiveStatus,
          history: paged,
        },
        meta: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    } catch (err: any) {
      logger.error(
        '[PlatformSubscriptionAdminService] Corrupt subscription history detected on inspection',
        {
          organizationId,
          reason: err?.message || 'Subscription integrity verification failed',
        }
      );

      return {
        data: {
          organization: org,
          integrity: {
            status: 'CORRUPT',
            valid: false,
            code: StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR,
            message: 'Organization subscription state failed integrity verification.',
          },
          currentSubscription: null,
          effectiveStatus: 'INVALID',
          history: [],
        },
        meta: {
          page,
          limit,
          total: 0,
          totalPages: 1,
        },
      };
    }
  }

  private async acquireOrgSubscriptionLocks(
    tx: AdminLifecycleTx,
    organizationId: string,
    targetPlanId?: string,
    lockEntitlements: boolean = false
  ): Promise<{
    organization: Pick<OrganizationEntity, 'id' | 'name' | 'slug' | 'status'>;
    plan: SubscriptionPlanEntity | null;
    existingSubs: OrganizationSubscriptionEntity[];
    currentSub: OrganizationSubscriptionEntity | null;
    existingEnts: OrganizationEntitlementEntity[];
  }> {
    // 1. Acquire provisioning-shared advisory lock first
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`org_sub_provision:${organizationId}`}))`
    );

    // 2. Lock organization row FOR UPDATE
    const orgLockRes = await tx.execute(
      sql`SELECT id, name, slug, status FROM organizations WHERE id = ${organizationId} FOR UPDATE`
    );
    const lockedOrg = orgLockRes.rows?.[0] as
      | Pick<OrganizationEntity, 'id' | 'name' | 'slug' | 'status'>
      | undefined;

    if (!lockedOrg) {
      throw new NotFoundError('Organization not found');
    }

    // 3. Lock target plan FOR SHARE if applicable
    let targetPlan: SubscriptionPlanEntity | null = null;
    if (targetPlanId) {
      const planLockRes = await tx.execute(
        sql`SELECT id FROM subscription_plans WHERE id = ${targetPlanId} FOR SHARE`
      );
      if (!planLockRes.rows || planLockRes.rows.length === 0) {
        throw new NotFoundError('Target subscription plan not found');
      }
      const [planRow] = await tx
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, targetPlanId))
        .limit(1);
      if (!planRow) {
        throw new NotFoundError('Target subscription plan not found');
      }
      targetPlan = planRow;
    }

    // 4. Lock organization's subscription rows FOR UPDATE
    await tx.execute(
      sql`SELECT id FROM organization_subscriptions WHERE organization_id = ${organizationId} FOR UPDATE`
    );
    const existingSubs = await tx
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, organizationId))
      .orderBy(
        desc(organizationSubscriptions.isCurrent),
        desc(organizationSubscriptions.createdAt)
      );

    // 5. Lock entitlement rows FOR UPDATE before verification/sync when requested
    let existingEnts: OrganizationEntitlementEntity[] = [];
    if (lockEntitlements) {
      await tx.execute(
        sql`SELECT id FROM organization_entitlements WHERE organization_id = ${organizationId} FOR UPDATE`
      );
      existingEnts = await tx
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, organizationId));
    }

    let currentSub: OrganizationSubscriptionEntity | null = null;
    if (existingSubs.length > 0) {
      try {
        const verified = await verifyPersistedOrganizationSubscriptionState(
          organizationId,
          existingSubs,
          tx
        );
        currentSub = verified.subscription;
      } catch (err: any) {
        logger.error(
          '[PlatformSubscriptionAdminService] Aborting lifecycle mutation due to corrupt pre-state',
          {
            organizationId,
            reason: err?.message || 'Subscription integrity failure',
          }
        );
        throw new SubscriptionIntegrityError(
          'Organization subscription state failed integrity verification.'
        );
      }
    } else if (lockEntitlements && existingEnts.length > 0) {
      // Fail closed if orphan/incomplete entitlement rows exist with zero subscription history
      const validPairsCount = existingEnts.length;
      const seenKeys = new Set(existingEnts.map(toEntitlementPairKey));
      if (
        validPairsCount !== SUPPORTED_ENTITLEMENT_CATALOG.length ||
        seenKeys.size !== SUPPORTED_ENTITLEMENT_CATALOG.length ||
        SUPPORTED_ENTITLEMENT_CATALOG.some((pair) => !seenKeys.has(toEntitlementPairKey(pair)))
      ) {
        throw new SubscriptionIntegrityError(
          'Organization subscription state failed integrity verification.'
        );
      }
    }

    return {
      organization: lockedOrg,
      plan: targetPlan,
      existingSubs,
      currentSub,
      existingEnts,
    };
  }

  private async syncEntitlementsAndVerifyInTx(
    tx: AdminLifecycleTx,
    params: {
      organizationId: string;
      newSub: OrganizationSubscriptionEntity;
      existingEnts: OrganizationEntitlementEntity[];
      allowMissingEntitlements: boolean;
      actorUserId: string;
      now: Date;
    }
  ): Promise<void> {
    const {
      organizationId,
      newSub,
      existingEnts,
      allowMissingEntitlements,
      actorUserId,
      now,
    } = params;

    const expectedBaseSource = newSub.billingCycle === 'TRIAL' ? 'TRIAL' : 'PLAN';
    const enabledKeys = parseAndValidateEntitlementPairs(
      newSub.entitlementsSnapshot,
      `subscription ${newSub.id} entitlements_snapshot`
    );

    if (existingEnts.length === 0) {
      if (!allowMissingEntitlements) {
        throw new SubscriptionIntegrityError(
          'Organization subscription state failed integrity verification.'
        );
      }

      const valuesToInsert = SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
        organizationId,
        productKey: pair.productKey,
        moduleKey: pair.moduleKey,
        isEnabled: enabledKeys.has(toEntitlementPairKey(pair)),
        source: expectedBaseSource as 'TRIAL' | 'PLAN',
        updatedByUserId: actorUserId,
        updatedAt: now,
      }));

      await tx.insert(organizationEntitlements).values(valuesToInsert);
    } else {
      for (const ent of existingEnts) {
        // Preserve MANUAL_OVERRIDE and ADDON rows unconditionally
        if (ent.source === 'MANUAL_OVERRIDE' || ent.source === 'ADDON') {
          continue;
        }

        const shouldEnable = enabledKeys.has(toEntitlementPairKey(ent));
        await tx
          .update(organizationEntitlements)
          .set({
            isEnabled: shouldEnable,
            source: expectedBaseSource,
            updatedByUserId: actorUserId,
            updatedAt: now,
          })
          .where(eq(organizationEntitlements.id, ent.id));
      }
    }

    const finalSubs = await tx
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, organizationId));

    try {
      await verifyPersistedOrganizationSubscriptionState(organizationId, finalSubs, tx);
    } catch (err: any) {
      logger.error(
        '[PlatformSubscriptionAdminService] Post-mutation integrity check failed; rolling back',
        {
          organizationId,
          reason: err?.message || 'Post-mutation verification failed',
        }
      );
      throw new SubscriptionIntegrityError(
        'Organization subscription state failed integrity verification.'
      );
    }
  }

  private async verifyFinalSubStateInTx(
    tx: AdminLifecycleTx,
    organizationId: string
  ): Promise<void> {
    const finalSubs = await tx
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, organizationId));

    try {
      await verifyPersistedOrganizationSubscriptionState(organizationId, finalSubs, tx);
    } catch (err: any) {
      logger.error(
        '[PlatformSubscriptionAdminService] Post-mutation verification failed; rolling back',
        {
          organizationId,
          reason: err?.message || 'Verification failed',
        }
      );
      throw new SubscriptionIntegrityError(
        'Organization subscription state failed integrity verification.'
      );
    }
  }

  private async supersedeAndInsertSubscription(
    tx: AdminLifecycleTx,
    params: {
      organizationId: string;
      existingCurrent: OrganizationSubscriptionEntity | null;
      existingEnts: OrganizationEntitlementEntity[];
      allowMissingEntitlements: boolean;
      targetPlan: SubscriptionPlanEntity;
      billingCycle: 'MONTHLY' | 'YEARLY' | 'TRIAL';
      status: 'TRIALING' | 'ACTIVE';
      priceCentsSnapshot: number;
      trialDaysSnapshot: number;
      trialStartsAt: Date | null;
      trialEndsAt: Date | null;
      currentPeriodStart: Date;
      currentPeriodEnd: Date;
      actorUserId: string;
      now: Date;
    }
  ): Promise<OrganizationSubscriptionEntity> {
    const {
      organizationId,
      existingCurrent,
      existingEnts,
      allowMissingEntitlements,
      targetPlan,
      billingCycle,
      status,
      priceCentsSnapshot,
      trialDaysSnapshot,
      trialStartsAt,
      trialEndsAt,
      currentPeriodStart,
      currentPeriodEnd,
      actorUserId,
      now,
    } = params;

    if (!VALID_CURRENCY_SET.has(targetPlan.currency)) {
      throw new ValidationError([
        {
          field: 'planId',
          message: `Plan currency "${targetPlan.currency}" is not supported`,
          code: 'unsupported_currency',
        },
      ]);
    }

    const snapshotKeys = parseAndValidateEntitlementPairs(
      targetPlan.defaultEntitlements,
      `plan ${targetPlan.code} default_entitlements`
    );
    if (snapshotKeys.size === 0) {
      throw new ConflictError(`Plan "${targetPlan.code}" has no valid default entitlements`);
    }

    if (existingCurrent) {
      await tx
        .update(organizationSubscriptions)
        .set({
          isCurrent: false,
          supersededAt: now,
          endedAt: existingCurrent.endedAt ?? now,
          updatedAt: now,
        })
        .where(eq(organizationSubscriptions.id, existingCurrent.id));
    }

    const clonedSnapshot: EntitlementPair[] = targetPlan.defaultEntitlements.map((pair) => ({
      productKey: pair.productKey,
      moduleKey: pair.moduleKey,
    }));

    const [createdSub] = await tx
      .insert(organizationSubscriptions)
      .values({
        organizationId,
        planId: targetPlan.id,
        planCodeSnapshot: targetPlan.code,
        planNameSnapshot: targetPlan.name,
        billingCycle,
        currencySnapshot: targetPlan.currency,
        priceCentsSnapshot,
        trialDaysSnapshot,
        entitlementsSnapshot: clonedSnapshot,
        status,
        preSuspensionStatus: null,
        isCurrent: true,
        cancelAtPeriodEnd: false,
        trialStartsAt,
        trialEndsAt,
        currentPeriodStart,
        currentPeriodEnd,
        cancellationRequestedAt: null,
        cancellationEffectiveAt: null,
        endedAt: null,
        suspendedAt: null,
        supersededAt: null,
        cancellationReason: null,
        suspensionReason: null,
        createdByUserId: actorUserId,
      })
      .returning();

    await this.syncEntitlementsAndVerifyInTx(tx, {
      organizationId,
      newSub: createdSub,
      existingEnts,
      allowMissingEntitlements,
      actorUserId,
      now,
    });

    return createdSub;
  }

  async assignPlan(input: AssignPlanInput): Promise<AdminSubscriptionMutationResultDto> {
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();
    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      const { organization, plan, existingSubs, currentSub, existingEnts } =
        await this.acquireOrgSubscriptionLocks(tx, input.organizationId, input.planId, true);

      const targetPlan = plan!;

      if (currentSub && currentSub.status === 'SUSPENDED') {
        throw new ConflictError(
          'Cannot assign a plan while subscription is SUSPENDED; restore or immediately cancel it first'
        );
      }

      if (!targetPlan.isActive) {
        throw new ConflictError(
          `Cannot assign inactive subscription plan "${targetPlan.code}"`
        );
      }

      if (targetPlan.code === 'LEGACY_ACTIVE') {
        throw new ConflictError('System plan "LEGACY_ACTIVE" cannot be assigned via admin API');
      }

      let status: 'TRIALING' | 'ACTIVE';
      let priceCentsSnapshot: number;
      let trialDaysSnapshot: number;
      let trialStartsAt: Date | null = null;
      let trialEndsAt: Date | null = null;
      let currentPeriodStart: Date;
      let currentPeriodEnd: Date;

      if (input.billingCycle === 'TRIAL') {
        if (targetPlan.code !== 'FREE_TRIAL') {
          throw new ConflictError(
            'Only system plan "FREE_TRIAL" may be assigned with TRIAL billing cycle'
          );
        }

        if (existingSubs.length > 0) {
          throw new ConflictError(
            'Cannot assign a trial to an organization with existing subscription history'
          );
        }

        const cfg = validateSubscriptionConfig(input.envSource ?? process.env);
        if (
          targetPlan.trialDays !== cfg.trialDays ||
          targetPlan.currency !== cfg.currency ||
          !areEntitlementSetsEqual(targetPlan.defaultEntitlements, cfg.trialEntitlements)
        ) {
          throw new ConflictError(
            'FREE_TRIAL plan configuration does not match validated runtime trial configuration'
          );
        }

        if (input.trialDays !== undefined && input.trialDays !== cfg.trialDays) {
          throw new ValidationError([
            {
              field: 'trialDays',
              message: `trialDays must match configured SUBSCRIPTION_TRIAL_DAYS (${cfg.trialDays})`,
              code: 'arbitrary_trial_duration_not_allowed',
            },
          ]);
        }

        status = 'TRIALING';
        priceCentsSnapshot = targetPlan.priceMonthlyCents;
        trialDaysSnapshot = cfg.trialDays;
        trialStartsAt = input.startAt ? new Date(input.startAt.getTime()) : now;
        trialEndsAt = new Date(trialStartsAt.getTime() + cfg.trialDays * MS_PER_DAY);
        currentPeriodStart = trialStartsAt;
        currentPeriodEnd = trialEndsAt;
      } else {
        if (targetPlan.code === 'FREE_TRIAL') {
          throw new ConflictError(
            'Plan "FREE_TRIAL" cannot be assigned with MONTHLY or YEARLY billing cycle'
          );
        }

        status = 'ACTIVE';
        priceCentsSnapshot =
          input.billingCycle === 'MONTHLY'
            ? targetPlan.priceMonthlyCents
            : targetPlan.priceYearlyCents;
        trialDaysSnapshot = 0;
        currentPeriodStart = input.startAt ? new Date(input.startAt.getTime()) : now;
        currentPeriodEnd = input.periodEnd
          ? new Date(input.periodEnd.getTime())
          : addUtcMonths(
              currentPeriodStart,
              input.billingCycle === 'MONTHLY' ? 1 : 12
            );

        if (currentPeriodEnd <= currentPeriodStart) {
          throw new ValidationError([
            {
              field: 'periodEnd',
              message: 'periodEnd must be strictly later than startAt',
              code: 'invalid_period_bounds',
            },
          ]);
        }
      }

      const oldSnapshot = currentSub
        ? toSanitizedSubscriptionAuditPayload(currentSub)
        : null;

      const createdSub = await this.supersedeAndInsertSubscription(tx, {
        organizationId: organization.id,
        existingCurrent: currentSub,
        existingEnts,
        allowMissingEntitlements: existingSubs.length === 0,
        targetPlan,
        billingCycle: input.billingCycle,
        status,
        priceCentsSnapshot,
        trialDaysSnapshot,
        trialStartsAt,
        trialEndsAt,
        currentPeriodStart,
        currentPeriodEnd,
        actorUserId: input.actor.userId,
        now,
      });

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'SUBSCRIPTION_ASSIGNED',
        targetType: 'SUBSCRIPTION',
        targetId: createdSub.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: oldSnapshot,
        newValues: {
          ...toSanitizedSubscriptionAuditPayload(createdSub),
          supersededSubscriptionId: currentSub?.id ?? null,
        },
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return {
        organization,
        subscription: toSafeSubscriptionDto(createdSub, nowMs),
      };
    });
  }

  async renewSubscription(
    input: RenewSubscriptionInput
  ): Promise<AdminSubscriptionMutationResultDto> {
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();
    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      const { organization, existingSubs, currentSub, existingEnts } =
        await this.acquireOrgSubscriptionLocks(tx, input.organizationId, undefined, true);

      if (!currentSub || existingSubs.length === 0) {
        throw new ConflictError(
          'Organization has no current subscription to renew; assign a plan first'
        );
      }

      if (currentSub.status === 'SUSPENDED') {
        throw new ConflictError(
          'Cannot renew a SUSPENDED subscription directly; restore or cancel it first'
        );
      }

      const targetPlanId = input.planId ?? currentSub.planId;
      const planLockRes = await tx.execute(
        sql`SELECT id FROM subscription_plans WHERE id = ${targetPlanId} FOR SHARE`
      );
      if (!planLockRes.rows || planLockRes.rows.length === 0) {
        throw new NotFoundError('Target subscription plan not found');
      }

      const [targetPlan] = await tx
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, targetPlanId))
        .limit(1);

      if (!targetPlan) {
        throw new NotFoundError('Target subscription plan not found');
      }

      if (targetPlan.code === 'FREE_TRIAL' || targetPlan.code === 'LEGACY_ACTIVE') {
        throw new ConflictError(
          `System plan "${targetPlan.code}" is not eligible for commercial renewal; select an active commercial plan`
        );
      }

      if (!targetPlan.isActive) {
        throw new ConflictError(
          `Cannot renew onto inactive subscription plan "${targetPlan.code}"`
        );
      }

      const currentDecision = evaluateEffectiveSubscriptionStatus(currentSub, nowMs);
      const defaultStart =
        currentSub.status === 'ACTIVE' &&
        !currentSub.cancelAtPeriodEnd &&
        currentDecision.allowed &&
        currentSub.currentPeriodEnd &&
        currentSub.currentPeriodEnd > now
          ? new Date(currentSub.currentPeriodEnd.getTime())
          : now;

      const currentPeriodStart = input.startAt
        ? new Date(input.startAt.getTime())
        : defaultStart;
      const currentPeriodEnd = input.periodEnd
        ? new Date(input.periodEnd.getTime())
        : addUtcMonths(currentPeriodStart, input.billingCycle === 'MONTHLY' ? 1 : 12);

      if (currentPeriodEnd <= currentPeriodStart) {
        throw new ValidationError([
          {
            field: 'periodEnd',
            message: 'periodEnd must be strictly later than startAt',
            code: 'invalid_period_bounds',
          },
        ]);
      }

      const priceCentsSnapshot =
        input.billingCycle === 'MONTHLY'
          ? targetPlan.priceMonthlyCents
          : targetPlan.priceYearlyCents;

      const oldSnapshot = toSanitizedSubscriptionAuditPayload(currentSub);

      const createdSub = await this.supersedeAndInsertSubscription(tx, {
        organizationId: organization.id,
        existingCurrent: currentSub,
        existingEnts,
        allowMissingEntitlements: false,
        targetPlan,
        billingCycle: input.billingCycle,
        status: 'ACTIVE',
        priceCentsSnapshot,
        trialDaysSnapshot: 0,
        trialStartsAt: null,
        trialEndsAt: null,
        currentPeriodStart,
        currentPeriodEnd,
        actorUserId: input.actor.userId,
        now,
      });

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'SUBSCRIPTION_RENEWED',
        targetType: 'SUBSCRIPTION',
        targetId: createdSub.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: oldSnapshot,
        newValues: {
          ...toSanitizedSubscriptionAuditPayload(createdSub),
          supersededSubscriptionId: currentSub.id,
        },
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return {
        organization,
        subscription: toSafeSubscriptionDto(createdSub, nowMs),
      };
    });
  }

  async cancelSubscriptionImmediately(
    input: SubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> {
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();
    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      const { organization, currentSub } = await this.acquireOrgSubscriptionLocks(
        tx,
        input.organizationId
      );

      if (!currentSub) {
        throw new ConflictError('Organization has no current subscription to cancel');
      }

      if (currentSub.status === 'CANCELLED') {
        throw new ConflictError('Organization subscription is already cancelled');
      }

      if (currentSub.status === 'EXPIRED') {
        throw new ConflictError('Organization subscription is already expired');
      }

      if (currentSub.status !== 'SUSPENDED') {
        const decision = evaluateEffectiveSubscriptionStatus(currentSub, nowMs);
        if (decision.effectiveStatus === 'CANCELLED') {
          throw new ConflictError('Organization subscription is already effectively cancelled');
        }
        if (decision.effectiveStatus === 'EXPIRED') {
          throw new ConflictError('Organization subscription is already effectively expired');
        }
      }

      const oldSnapshot = toSanitizedSubscriptionAuditPayload(currentSub);

      const [updated] = await tx
        .update(organizationSubscriptions)
        .set({
          status: 'CANCELLED',
          cancelAtPeriodEnd: false,
          cancellationRequestedAt: now,
          cancellationEffectiveAt: now,
          endedAt: now,
          preSuspensionStatus: null,
          suspendedAt: null,
          suspensionReason: null,
          cancellationReason: trimmedReason,
          updatedAt: now,
        })
        .where(eq(organizationSubscriptions.id, currentSub.id))
        .returning();

      await this.verifyFinalSubStateInTx(tx, organization.id);

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'SUBSCRIPTION_CANCELLED',
        targetType: 'SUBSCRIPTION',
        targetId: updated.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: oldSnapshot,
        newValues: toSanitizedSubscriptionAuditPayload(updated),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return {
        organization,
        subscription: toSafeSubscriptionDto(updated, nowMs),
      };
    });
  }


  async scheduleSubscriptionCancellation(
    input: SubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> {
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();
    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      const { organization, currentSub } = await this.acquireOrgSubscriptionLocks(
        tx,
        input.organizationId
      );

      if (!currentSub) {
        throw new ConflictError('Organization has no current subscription');
      }

      if (currentSub.status !== 'TRIALING' && currentSub.status !== 'ACTIVE') {
        throw new ConflictError(
          `Cannot schedule cancellation for subscription in status "${currentSub.status}"`
        );
      }

      const decision = evaluateEffectiveSubscriptionStatus(currentSub, nowMs);
      if (!decision.allowed) {
        throw new ConflictError(
          `Cannot schedule cancellation because subscription effective status is "${decision.effectiveStatus}"`
        );
      }

      if (currentSub.cancelAtPeriodEnd) {
        throw new ConflictError(
          'End-of-period cancellation is already scheduled for this subscription'
        );
      }

      const boundary =
        currentSub.status === 'TRIALING'
          ? currentSub.trialEndsAt
          : currentSub.currentPeriodEnd;

      if (!boundary) {
        throw new ConflictError(
          'Cannot schedule end-of-period cancellation for a perpetual subscription without a period end date'
        );
      }

      const oldSnapshot = toSanitizedSubscriptionAuditPayload(currentSub);

      const [updated] = await tx
        .update(organizationSubscriptions)
        .set({
          cancelAtPeriodEnd: true,
          cancellationRequestedAt: now,
          cancellationEffectiveAt: boundary,
          cancellationReason: trimmedReason,
          updatedAt: now,
        })
        .where(eq(organizationSubscriptions.id, currentSub.id))
        .returning();

      await this.verifyFinalSubStateInTx(tx, organization.id);

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'SUBSCRIPTION_CANCELLATION_SCHEDULED',
        targetType: 'SUBSCRIPTION',
        targetId: updated.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: oldSnapshot,
        newValues: toSanitizedSubscriptionAuditPayload(updated),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return {
        organization,
        subscription: toSafeSubscriptionDto(updated, nowMs),
      };
    });
  }

  async suspendSubscription(
    input: SubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> {
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();
    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      const { organization, currentSub } = await this.acquireOrgSubscriptionLocks(
        tx,
        input.organizationId
      );

      if (!currentSub) {
        throw new ConflictError('Organization has no current subscription to suspend');
      }

      if (currentSub.status === 'SUSPENDED') {
        throw new ConflictError('Organization subscription is already suspended');
      }

      if (currentSub.status !== 'TRIALING' && currentSub.status !== 'ACTIVE') {
        throw new ConflictError(
          `Cannot suspend subscription in status "${currentSub.status}"`
        );
      }

      const decision = evaluateEffectiveSubscriptionStatus(currentSub, nowMs);
      if (!decision.allowed) {
        throw new ConflictError(
          `Cannot suspend subscription whose effective status is already "${decision.effectiveStatus}"`
        );
      }

      const oldSnapshot = toSanitizedSubscriptionAuditPayload(currentSub);

      const [updated] = await tx
        .update(organizationSubscriptions)
        .set({
          preSuspensionStatus: currentSub.status,
          status: 'SUSPENDED',
          suspendedAt: now,
          suspensionReason: trimmedReason,
          updatedAt: now,
        })
        .where(eq(organizationSubscriptions.id, currentSub.id))
        .returning();

      await this.verifyFinalSubStateInTx(tx, organization.id);

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'SUBSCRIPTION_SUSPENDED',
        targetType: 'SUBSCRIPTION',
        targetId: updated.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: oldSnapshot,
        newValues: toSanitizedSubscriptionAuditPayload(updated),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return {
        organization,
        subscription: toSafeSubscriptionDto(updated, nowMs),
      };
    });
  }

  async restoreSubscription(
    input: SubscriptionReasonActionInput
  ): Promise<AdminSubscriptionMutationResultDto> {
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();
    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      const { organization, currentSub } = await this.acquireOrgSubscriptionLocks(
        tx,
        input.organizationId
      );

      if (!currentSub) {
        throw new ConflictError('Organization has no current subscription to restore');
      }

      if (currentSub.status !== 'SUSPENDED') {
        throw new ConflictError(
          `Only a SUSPENDED subscription can be restored (current status: "${currentSub.status}")`
        );
      }

      const preStatus = currentSub.preSuspensionStatus;
      if (preStatus !== 'TRIALING' && preStatus !== 'ACTIVE') {
        throw new SubscriptionIntegrityError(
          'Organization subscription state failed integrity verification.'
        );
      }

      const expiryBoundary =
        preStatus === 'TRIALING' ? currentSub.trialEndsAt : currentSub.currentPeriodEnd;

      const cancelEffectiveBoundary =
        currentSub.cancelAtPeriodEnd && currentSub.cancellationEffectiveAt
          ? currentSub.cancellationEffectiveAt
          : null;

      let updatePayload: Partial<typeof organizationSubscriptions.$inferInsert>;

      // Precedence: 1) Scheduled cancellation passed -> CANCELLED; 2) Period/trial expired -> EXPIRED; 3) Restore preSuspensionStatus
      if (cancelEffectiveBoundary && nowMs >= cancelEffectiveBoundary.getTime()) {
        updatePayload = {
          status: 'CANCELLED',
          cancelAtPeriodEnd: false,
          endedAt: cancelEffectiveBoundary,
          preSuspensionStatus: null,
          suspendedAt: null,
          suspensionReason: null,
          updatedAt: now,
        };
      } else if (expiryBoundary && nowMs >= expiryBoundary.getTime()) {
        updatePayload = {
          status: 'EXPIRED',
          cancelAtPeriodEnd: false,
          endedAt: expiryBoundary,
          preSuspensionStatus: null,
          suspendedAt: null,
          suspensionReason: null,
          updatedAt: now,
        };
      } else {
        updatePayload = {
          status: preStatus,
          preSuspensionStatus: null,
          suspendedAt: null,
          suspensionReason: null,
          updatedAt: now,
        };
      }

      const oldSnapshot = toSanitizedSubscriptionAuditPayload(currentSub);

      const [updated] = await tx
        .update(organizationSubscriptions)
        .set(updatePayload)
        .where(eq(organizationSubscriptions.id, currentSub.id))
        .returning();

      await this.verifyFinalSubStateInTx(tx, organization.id);

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'SUBSCRIPTION_RESTORED',
        targetType: 'SUBSCRIPTION',
        targetId: updated.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: oldSnapshot,
        newValues: toSanitizedSubscriptionAuditPayload(updated),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return {
        organization,
        subscription: toSafeSubscriptionDto(updated, nowMs),
      };
    });
  }
}

export const platformSubscriptionAdminService = new PlatformSubscriptionAdminService();
