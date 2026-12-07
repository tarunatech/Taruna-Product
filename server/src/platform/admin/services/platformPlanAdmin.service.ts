import { and, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizationSubscriptions,
  subscriptionPlans,
  EntitlementPair,
  SubscriptionPlanEntity,
  supportedCurrencyAllowlist,
} from '../../../database/schema';
import {
  SubscriptionConfigInput,
  validateCurrencyConfig,
} from '../../../config/subscriptionConfig';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../common/errors/HttpErrors';
import {
  GlobalAuditActorInput,
  GlobalAuditService,
  globalAuditService,
} from './globalAudit.service';

const SYSTEM_PLAN_CODES = new Set(['FREE_TRIAL', 'LEGACY_ACTIVE']);
const DB_CURRENCY_SET = new Set<string>(supportedCurrencyAllowlist);

export interface AdminPlanDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  currency: string;
  priceMonthlyCents: number;
  priceYearlyCents: number;
  trialDays: number;
  defaultEntitlements: EntitlementPair[];
  limits: Record<string, unknown>;
  isActive: boolean;
  isDefaultTrial: boolean;
  isPublic: boolean;
  isSystemPlan: boolean;
  activeSubscriberCount: number;
  totalSubscriberCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListAdminPlansInput {
  page?: number;
  limit?: number;
  isActive?: boolean;
  isPublic?: boolean;
  search?: string;
}

export interface CreateAdminPlanInput {
  code: string;
  name: string;
  description?: string | null;
  currency: string;
  priceMonthlyCents: number;
  priceYearlyCents: number;
  trialDays?: number;
  defaultEntitlements: EntitlementPair[];
  limits?: Record<string, unknown>;
  isActive?: boolean;
  isPublic?: boolean;
  reason: string;
  actor: GlobalAuditActorInput;
  correlationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  envSource?: SubscriptionConfigInput;
}

export interface UpdateAdminPlanInput {
  planId: string;
  name?: string;
  description?: string | null;
  currency?: string;
  priceMonthlyCents?: number;
  priceYearlyCents?: number;
  trialDays?: number;
  defaultEntitlements?: EntitlementPair[];
  limits?: Record<string, unknown>;
  isPublic?: boolean;
  reason: string;
  actor: GlobalAuditActorInput;
  correlationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  envSource?: SubscriptionConfigInput;
}

export interface TogglePlanStatusInput {
  planId: string;
  reason: string;
  actor: GlobalAuditActorInput;
  correlationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  envSource?: SubscriptionConfigInput;
}

function isSystemPlanCode(code: string): boolean {
  return SYSTEM_PLAN_CODES.has(code);
}

function normalizeEntitlementKeys(pairs: EntitlementPair[]): string[] {
  return pairs.map((p) => `${p.productKey}:${p.moduleKey}`).sort();
}

function areEntitlementArraysEqual(a: EntitlementPair[], b: EntitlementPair[]): boolean {
  const keysA = normalizeEntitlementKeys(a);
  const keysB = normalizeEntitlementKeys(b);
  if (keysA.length !== keysB.length) {
    return false;
  }
  return keysA.every((key, idx) => key === keysB[idx]);
}

function assertCurrencyAllowedForRuntime(
  currency: string,
  envSource: SubscriptionConfigInput = process.env
): void {
  const normalized = currency.trim().toUpperCase();
  if (!DB_CURRENCY_SET.has(normalized)) {
    throw new ValidationError([
      {
        field: 'currency',
        message: `Currency "${normalized}" is outside supported database allowlist (${supportedCurrencyAllowlist.join(', ')})`,
        code: 'unsupported_db_currency',
      },
    ]);
  }

  const runtimeCfg = validateCurrencyConfig(envSource);
  if (!runtimeCfg.supportedCurrencies.includes(normalized as any)) {
    throw new ValidationError([
      {
        field: 'currency',
        message: `Currency "${normalized}" is not enabled in configured SUBSCRIPTION_SUPPORTED_CURRENCIES (${runtimeCfg.supportedCurrencies.join(', ')})`,
        code: 'unsupported_runtime_currency',
      },
    ]);
  }
}

function toSanitizedPlanAuditSnapshot(plan: SubscriptionPlanEntity): Record<string, unknown> {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description,
    currency: plan.currency,
    priceMonthlyCents: plan.priceMonthlyCents,
    priceYearlyCents: plan.priceYearlyCents,
    trialDays: plan.trialDays,
    defaultEntitlements: plan.defaultEntitlements,
    limits: plan.limits,
    isActive: plan.isActive,
    isDefaultTrial: plan.isDefaultTrial,
    isPublic: plan.isPublic,
  };
}

function toAdminPlanDto(
  plan: SubscriptionPlanEntity,
  counts: { activeSubscriberCount: number; totalSubscriberCount: number }
): AdminPlanDto {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description,
    currency: plan.currency,
    priceMonthlyCents: plan.priceMonthlyCents,
    priceYearlyCents: plan.priceYearlyCents,
    trialDays: plan.trialDays,
    defaultEntitlements: plan.defaultEntitlements,
    limits: plan.limits || {},
    isActive: plan.isActive,
    isDefaultTrial: plan.isDefaultTrial,
    isPublic: plan.isPublic,
    isSystemPlan: isSystemPlanCode(plan.code),
    activeSubscriberCount: counts.activeSubscriberCount,
    totalSubscriberCount: counts.totalSubscriberCount,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  };
}

function assertSystemPlanUpdateAllowed(
  existingPlan: SubscriptionPlanEntity,
  input: UpdateAdminPlanInput
): void {
  if (!isSystemPlanCode(existingPlan.code)) {
    return;
  }

  if (input.currency !== undefined && input.currency !== existingPlan.currency) {
    throw new ConflictError(`Cannot change currency of system plan "${existingPlan.code}"`);
  }
  if (
    input.priceMonthlyCents !== undefined &&
    input.priceMonthlyCents !== existingPlan.priceMonthlyCents
  ) {
    throw new ConflictError(
      `Cannot change monthly price of system plan "${existingPlan.code}"`
    );
  }
  if (
    input.priceYearlyCents !== undefined &&
    input.priceYearlyCents !== existingPlan.priceYearlyCents
  ) {
    throw new ConflictError(
      `Cannot change yearly price of system plan "${existingPlan.code}"`
    );
  }
  if (input.trialDays !== undefined && input.trialDays !== existingPlan.trialDays) {
    throw new ConflictError(`Cannot change trialDays of system plan "${existingPlan.code}"`);
  }
  if (
    input.defaultEntitlements !== undefined &&
    !areEntitlementArraysEqual(input.defaultEntitlements, existingPlan.defaultEntitlements)
  ) {
    throw new ConflictError(
      `Cannot change defaultEntitlements of system plan "${existingPlan.code}"`
    );
  }
  if (
    existingPlan.code === 'LEGACY_ACTIVE' &&
    input.isPublic !== undefined &&
    input.isPublic !== false
  ) {
    throw new ConflictError('System plan "LEGACY_ACTIVE" must remain non-public (isPublic=false)');
  }
}

export class PlatformPlanAdminService {
  constructor(private auditService: GlobalAuditService = globalAuditService) {}

  private async fetchSubscriberCountsByPlanIds(
    planIds: string[],
    executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0] = db
  ): Promise<Map<string, { activeSubscriberCount: number; totalSubscriberCount: number }>> {
    const result = new Map<
      string,
      { activeSubscriberCount: number; totalSubscriberCount: number }
    >();
    if (planIds.length === 0) {
      return result;
    }

    const rows = await executor
      .select({
        planId: organizationSubscriptions.planId,
        activeSubscriberCount:
          sql<number>`count(*) filter (where ${organizationSubscriptions.isCurrent} = true)::int`,
        totalSubscriberCount: sql<number>`count(*)::int`,
      })
      .from(organizationSubscriptions)
      .where(inArray(organizationSubscriptions.planId, planIds))
      .groupBy(organizationSubscriptions.planId);

    for (const r of rows) {
      result.set(r.planId, {
        activeSubscriberCount: Number(r.activeSubscriberCount || 0),
        totalSubscriberCount: Number(r.totalSubscriberCount || 0),
      });
    }

    return result;
  }

  async listPlans(query: ListAdminPlansInput = {}): Promise<{
    items: AdminPlanDto[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (query.isActive !== undefined) {
      conditions.push(eq(subscriptionPlans.isActive, query.isActive));
    }
    if (query.isPublic !== undefined) {
      conditions.push(eq(subscriptionPlans.isPublic, query.isPublic));
    }
    if (query.search) {
      const term = `%${query.search.trim()}%`;
      conditions.push(
        or(ilike(subscriptionPlans.code, term), ilike(subscriptionPlans.name, term))
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countRow] = await db
      .select({ total: count() })
      .from(subscriptionPlans)
      .where(whereClause);

    const rows = await db
      .select()
      .from(subscriptionPlans)
      .where(whereClause)
      .orderBy(
        desc(subscriptionPlans.isDefaultTrial),
        desc(subscriptionPlans.isActive),
        desc(subscriptionPlans.createdAt),
        desc(subscriptionPlans.id)
      )
      .limit(limit)
      .offset(offset);

    const countsMap = await this.fetchSubscriberCountsByPlanIds(rows.map((r) => r.id));

    const total = Number(countRow?.total || 0);
    return {
      items: rows.map((plan) =>
        toAdminPlanDto(
          plan,
          countsMap.get(plan.id) || { activeSubscriberCount: 0, totalSubscriberCount: 0 }
        )
      ),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getPlanById(planId: string): Promise<AdminPlanDto> {
    const [plan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.id, planId))
      .limit(1);

    if (!plan) {
      throw new NotFoundError('Subscription plan not found');
    }

    const countsMap = await this.fetchSubscriberCountsByPlanIds([plan.id]);
    return toAdminPlanDto(
      plan,
      countsMap.get(plan.id) || { activeSubscriberCount: 0, totalSubscriberCount: 0 }
    );
  }

  async createPlan(input: CreateAdminPlanInput): Promise<AdminPlanDto> {
    const normalizedCode = input.code.trim().toUpperCase();
    if (isSystemPlanCode(normalizedCode)) {
      throw new ConflictError(`Plan code "${normalizedCode}" is reserved for system plans`);
    }

    assertCurrencyAllowedForRuntime(input.currency, input.envSource);

    const trimmedReason = input.reason.trim();
    const normalizedEntitlements = input.defaultEntitlements.map((pair) => ({
      productKey: pair.productKey,
      moduleKey: pair.moduleKey,
    }));

    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`sub_plan_code:${normalizedCode}`}))`
      );

      const [existing] = await tx
        .select({ id: subscriptionPlans.id })
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.code, normalizedCode))
        .limit(1);

      if (existing) {
        throw new ConflictError(`Subscription plan code "${normalizedCode}" already exists`);
      }

      let created: SubscriptionPlanEntity;
      try {
        const [inserted] = await tx
          .insert(subscriptionPlans)
          .values({
            code: normalizedCode,
            name: input.name.trim(),
            description:
              input.description === undefined ? null : input.description?.trim() ?? null,
            currency: input.currency.trim().toUpperCase(),
            priceMonthlyCents: input.priceMonthlyCents,
            priceYearlyCents: input.priceYearlyCents,
            trialDays: input.trialDays ?? 0,
            defaultEntitlements: normalizedEntitlements,
            limits: input.limits ?? {},
            isActive: input.isActive ?? true,
            isDefaultTrial: false,
            isPublic: input.isPublic ?? true,
          })
          .returning();
        created = inserted;
      } catch (err: any) {
        if (err?.code === '23505') {
          throw new ConflictError(`Subscription plan code "${normalizedCode}" already exists`);
        }
        throw err;
      }

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'PLAN_CREATED',
        targetType: 'PLAN',
        targetId: created.id,
        targetOrganizationId: null,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: null,
        newValues: toSanitizedPlanAuditSnapshot(created),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return toAdminPlanDto(created, {
        activeSubscriberCount: 0,
        totalSubscriberCount: 0,
      });
    });
  }

  async updatePlan(input: UpdateAdminPlanInput): Promise<AdminPlanDto> {
    if (input.currency !== undefined) {
      assertCurrencyAllowedForRuntime(input.currency, input.envSource);
    }

    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`sub_plan:${input.planId}`}))`
      );

      const lockRes = await tx.execute(
        sql`SELECT id FROM subscription_plans WHERE id = ${input.planId} FOR UPDATE`
      );
      if (!lockRes.rows || lockRes.rows.length === 0) {
        throw new NotFoundError('Subscription plan not found');
      }

      const [existing] = await tx
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, input.planId))
        .limit(1);

      if (!existing) {
        throw new NotFoundError('Subscription plan not found');
      }

      assertSystemPlanUpdateAllowed(existing, input);

      const countsMap = await this.fetchSubscriberCountsByPlanIds([existing.id], tx);
      const counts = countsMap.get(existing.id) || {
        activeSubscriberCount: 0,
        totalSubscriberCount: 0,
      };

      if (
        input.currency !== undefined &&
        input.currency !== existing.currency &&
        counts.activeSubscriberCount > 0
      ) {
        throw new ConflictError(
          `Cannot change currency of plan "${existing.code}" while ${counts.activeSubscriberCount} current subscription(s) reference it`
        );
      }

      const updateValues: Partial<typeof subscriptionPlans.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (input.name !== undefined) {
        updateValues.name = input.name.trim();
      }
      if (input.description !== undefined) {
        updateValues.description = input.description === null ? null : input.description.trim();
      }
      if (input.currency !== undefined) {
        updateValues.currency = input.currency;
      }
      if (input.priceMonthlyCents !== undefined) {
        updateValues.priceMonthlyCents = input.priceMonthlyCents;
      }
      if (input.priceYearlyCents !== undefined) {
        updateValues.priceYearlyCents = input.priceYearlyCents;
      }
      if (input.trialDays !== undefined) {
        updateValues.trialDays = input.trialDays;
      }
      if (input.defaultEntitlements !== undefined) {
        updateValues.defaultEntitlements = input.defaultEntitlements.map((pair) => ({
          productKey: pair.productKey,
          moduleKey: pair.moduleKey,
        }));
      }
      if (input.limits !== undefined) {
        updateValues.limits = input.limits;
      }
      if (input.isPublic !== undefined) {
        updateValues.isPublic = input.isPublic;
      }

      const [updated] = await tx
        .update(subscriptionPlans)
        .set(updateValues)
        .where(eq(subscriptionPlans.id, existing.id))
        .returning();

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'PLAN_UPDATED',
        targetType: 'PLAN',
        targetId: updated.id,
        targetOrganizationId: null,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: toSanitizedPlanAuditSnapshot(existing),
        newValues: toSanitizedPlanAuditSnapshot(updated),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return toAdminPlanDto(updated, counts);
    });
  }

  private async setPlanActiveState(
    input: TogglePlanStatusInput,
    nextActive: boolean
  ): Promise<AdminPlanDto> {
    const trimmedReason = input.reason.trim();

    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`sub_plan:${input.planId}`}))`
      );

      const lockRes = await tx.execute(
        sql`SELECT id FROM subscription_plans WHERE id = ${input.planId} FOR UPDATE`
      );
      if (!lockRes.rows || lockRes.rows.length === 0) {
        throw new NotFoundError('Subscription plan not found');
      }

      const [existing] = await tx
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, input.planId))
        .limit(1);

      if (!existing) {
        throw new NotFoundError('Subscription plan not found');
      }

      if (!nextActive && isSystemPlanCode(existing.code)) {
        throw new ConflictError(`System plan "${existing.code}" cannot be deactivated`);
      }

      if (existing.isActive === nextActive) {
        throw new ConflictError(
          `Subscription plan "${existing.code}" is already ${nextActive ? 'active' : 'inactive'}`
        );
      }

      if (nextActive) {
        assertCurrencyAllowedForRuntime(existing.currency, input.envSource);
      }

      const [updated] = await tx
        .update(subscriptionPlans)
        .set({
          isActive: nextActive,
          updatedAt: new Date(),
        })
        .where(eq(subscriptionPlans.id, existing.id))
        .returning();

      await this.auditService.record(tx, {
        actor: input.actor,
        action: nextActive ? 'PLAN_ACTIVATED' : 'PLAN_DEACTIVATED',
        targetType: 'PLAN',
        targetId: updated.id,
        targetOrganizationId: null,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues: { isActive: existing.isActive },
        newValues: { isActive: updated.isActive },
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      const countsMap = await this.fetchSubscriberCountsByPlanIds([updated.id], tx);
      return toAdminPlanDto(
        updated,
        countsMap.get(updated.id) || { activeSubscriberCount: 0, totalSubscriberCount: 0 }
      );
    });
  }

  async activatePlan(input: TogglePlanStatusInput): Promise<AdminPlanDto> {
    return this.setPlanActiveState(input, true);
  }

  async deactivatePlan(input: TogglePlanStatusInput): Promise<AdminPlanDto> {
    return this.setPlanActiveState(input, false);
  }
}

export const platformPlanAdminService = new PlatformPlanAdminService();
