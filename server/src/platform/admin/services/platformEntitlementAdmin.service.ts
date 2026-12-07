import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizations,
  organizationEntitlements,
  organizationSubscriptions,
  isValidProductModulePair,
  OrganizationEntity,
  OrganizationEntitlementEntity,
  OrganizationSubscriptionEntity,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../../../database/schema';
import {
  ConflictError,
  NotFoundError,
  SubscriptionIntegrityError,
  ValidationError,
} from '../../../common/errors/HttpErrors';
import { logger } from '../../../common/utils/logger';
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
import type { AdminOrgEntitlementDto } from './platformOrganizationAdmin.service';

export type EntitlementAdminTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface EntitlementMutationHooks {
  /** Test-only hook executed inside tx after updating the row and before post-mutation verification. */
  afterUpdateBeforeVerify?: (tx: EntitlementAdminTx) => Promise<void> | void;
}

export interface OverrideOrganizationEntitlementInput {
  organizationId: string;
  productKey: string;
  moduleKey: string;
  isEnabled: boolean;
  reason: string;
  actor: GlobalAuditActorInput;
  correlationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  now?: Date;
  hooks?: EntitlementMutationHooks;
}

export interface ResetOrganizationEntitlementInput {
  organizationId: string;
  productKey: string;
  moduleKey: string;
  reason: string;
  actor: GlobalAuditActorInput;
  correlationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  now?: Date;
  hooks?: EntitlementMutationHooks;
}

export interface AdminEntitlementMutationResultDto {
  organization: Pick<OrganizationEntity, 'id' | 'name' | 'slug' | 'status'>;
  subscription: {
    id: string;
    planCode: string;
    planName: string;
    billingCycle: string;
    status: string;
    effectiveStatus: EffectiveSubscriptionStatus;
    blocksWorkspaceAccess: boolean;
  };
  accessNotice: string | null;
  entitlement: AdminOrgEntitlementDto;
  entitlements: AdminOrgEntitlementDto[];
}

function buildAuditEntitlementSnapshot(ent: {
  productKey: string;
  moduleKey: string;
  isEnabled: boolean;
  source: string;
  overrideReason: string | null;
}): Record<string, unknown> {
  return {
    productKey: ent.productKey,
    moduleKey: ent.moduleKey,
    isEnabled: ent.isEnabled,
    source: ent.source,
    overrideReason: ent.overrideReason ?? null,
  };
}

function toAdminOrgEntitlementDto(
  row: OrganizationEntitlementEntity,
  snapshotEnabledKeys: Set<string>
): AdminOrgEntitlementDto {
  const key = toEntitlementPairKey(row);
  return {
    id: row.id,
    productKey: row.productKey,
    moduleKey: row.moduleKey,
    isEnabled: row.isEnabled,
    source: row.source,
    overrideReason: row.overrideReason ?? null,
    updatedByUserId: row.updatedByUserId ?? null,
    updatedAt: row.updatedAt,
    planDefaultEnabled: snapshotEnabledKeys.has(key),
  };
}

export class PlatformEntitlementAdminService {
  constructor(private auditService: GlobalAuditService = globalAuditService) {}

  /**
   * Acquires locks strictly in the shared subscription/entitlement hierarchy:
   *   1. org_sub_provision advisory xact lock
   *   2. organizations row FOR UPDATE
   *   3. organization_subscriptions rows FOR UPDATE
   *   4. organization_entitlements rows FOR UPDATE
   * This prevents deadlocks or race conditions with provisioning and subscription lifecycle mutations.
   */
  private async lockAndVerifyOrgEntitlementsState(
    tx: EntitlementAdminTx,
    organizationId: string
  ): Promise<{
    organization: Pick<OrganizationEntity, 'id' | 'name' | 'slug' | 'status'>;
    existingSubs: OrganizationSubscriptionEntity[];
    currentSub: OrganizationSubscriptionEntity;
    entitlementsByPair: Map<string, OrganizationEntitlementEntity>;
    snapshotEnabledKeys: Set<string>;
  }> {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`org_sub_provision:${organizationId}`}))`
    );

    const orgLockRes = await tx.execute(
      sql`SELECT id, name, slug, status FROM organizations WHERE id = ${organizationId} FOR UPDATE`
    );
    const lockedOrg = orgLockRes.rows?.[0] as
      | Pick<OrganizationEntity, 'id' | 'name' | 'slug' | 'status'>
      | undefined;

    if (!lockedOrg) {
      throw new NotFoundError('Organization not found');
    }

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

    await tx.execute(
      sql`SELECT id FROM organization_entitlements WHERE organization_id = ${organizationId} FOR UPDATE`
    );
    const existingEnts = await tx
      .select()
      .from(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, organizationId));

    if (existingSubs.length === 0) {
      if (existingEnts.length > 0) {
        logger.error(
          '[PlatformEntitlementAdminService] Orphan entitlement rows found without subscription history',
          { organizationId, entitlementCount: existingEnts.length }
        );
        throw new SubscriptionIntegrityError(
          'Organization subscription state failed integrity verification.'
        );
      }

      throw new ConflictError(
        'Organization has no current subscription; assign a subscription plan before managing entitlements'
      );
    }

    let verified: Awaited<ReturnType<typeof verifyPersistedOrganizationSubscriptionState>>;
    try {
      verified = await verifyPersistedOrganizationSubscriptionState(
        organizationId,
        existingSubs,
        tx
      );
    } catch (err: any) {
      logger.error(
        '[PlatformEntitlementAdminService] Aborting entitlement mutation due to corrupt subscription integrity',
        {
          organizationId,
          reason: err?.message || 'Subscription integrity failure',
        }
      );
      throw new SubscriptionIntegrityError(
        'Organization subscription state failed integrity verification.'
      );
    }

    const snapshotEnabledKeys = parseAndValidateEntitlementPairs(
      verified.subscription.entitlementsSnapshot,
      `subscription ${verified.subscription.id} entitlements_snapshot`
    );

    return {
      organization: lockedOrg,
      existingSubs,
      currentSub: verified.subscription,
      entitlementsByPair: verified.entitlementsByPair,
      snapshotEnabledKeys,
    };
  }

  private async verifyFinalEntitlementStateInTx(
    tx: EntitlementAdminTx,
    organizationId: string
  ): Promise<Map<string, OrganizationEntitlementEntity>> {
    const finalSubs = await tx
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, organizationId));

    try {
      const verified = await verifyPersistedOrganizationSubscriptionState(
        organizationId,
        finalSubs,
        tx
      );
      return verified.entitlementsByPair;
    } catch (err: any) {
      logger.error(
        '[PlatformEntitlementAdminService] Post-mutation integrity verification failed; rolling back',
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

  private assertCanonicalPair(productKey: string, moduleKey: string): string {
    if (!isValidProductModulePair(productKey, moduleKey)) {
      throw new ValidationError([
        {
          field: 'moduleKey',
          message: `Unsupported product/module entitlement pair "${productKey}:${moduleKey}"`,
          code: 'invalid_entitlement_pair',
        },
      ]);
    }
    return `${productKey}:${moduleKey}`;
  }

  private buildMutationResult(params: {
    organization: Pick<OrganizationEntity, 'id' | 'name' | 'slug' | 'status'>;
    currentSub: OrganizationSubscriptionEntity;
    updatedRow: OrganizationEntitlementEntity;
    finalEntsByPair: Map<string, OrganizationEntitlementEntity>;
    snapshotEnabledKeys: Set<string>;
    nowMs: number;
  }): AdminEntitlementMutationResultDto {
    const {
      organization,
      currentSub,
      updatedRow,
      finalEntsByPair,
      snapshotEnabledKeys,
      nowMs,
    } = params;

    const statusDecision = evaluateEffectiveSubscriptionStatus(currentSub, nowMs);
    const orgSuspended = organization.status !== 'ACTIVE';
    const blocksWorkspaceAccess = orgSuspended || !statusDecision.allowed;

    let accessNotice: string | null = null;
    if (orgSuspended) {
      accessNotice =
        'Organization is operationally SUSPENDED; adjusting entitlements does not restore workspace access until the organization is reactivated.';
    } else if (!statusDecision.allowed) {
      accessNotice = `Subscription effective status is ${statusDecision.effectiveStatus}; adjusting entitlements does not restore workspace access until an active subscription is restored or renewed.`;
    }

    const orderedEntitlements = SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => {
      const row = finalEntsByPair.get(toEntitlementPairKey(pair))!;
      return toAdminOrgEntitlementDto(row, snapshotEnabledKeys);
    });

    return {
      organization,
      subscription: {
        id: currentSub.id,
        planCode: currentSub.planCodeSnapshot,
        planName: currentSub.planNameSnapshot,
        billingCycle: currentSub.billingCycle,
        status: currentSub.status,
        effectiveStatus: statusDecision.effectiveStatus,
        blocksWorkspaceAccess,
      },
      accessNotice,
      entitlement: toAdminOrgEntitlementDto(updatedRow, snapshotEnabledKeys),
      entitlements: orderedEntitlements,
    };
  }

  async overrideEntitlement(
    input: OverrideOrganizationEntitlementInput
  ): Promise<AdminEntitlementMutationResultDto> {
    const pairKey = this.assertCanonicalPair(input.productKey, input.moduleKey);
    const trimmedReason = input.reason.trim();
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();

    return await db.transaction(async (tx) => {
      const {
        organization,
        currentSub,
        entitlementsByPair,
        snapshotEnabledKeys,
      } = await this.lockAndVerifyOrgEntitlementsState(tx, input.organizationId);

      const target = entitlementsByPair.get(pairKey);
      if (!target) {
        throw new SubscriptionIntegrityError(
          'Organization subscription state failed integrity verification.'
        );
      }

      if (target.source === 'MANUAL_OVERRIDE' && target.isEnabled === input.isEnabled) {
        throw new ConflictError(
          `Entitlement "${pairKey}" is already overridden to ${input.isEnabled ? 'enabled' : 'disabled'}`
        );
      }

      const oldValues = buildAuditEntitlementSnapshot(target);

      const [updatedRow] = await tx
        .update(organizationEntitlements)
        .set({
          isEnabled: input.isEnabled,
          source: 'MANUAL_OVERRIDE',
          overrideReason: trimmedReason,
          updatedByUserId: input.actor.userId,
          updatedAt: now,
        })
        .where(eq(organizationEntitlements.id, target.id))
        .returning();

      if (input.hooks?.afterUpdateBeforeVerify) {
        await input.hooks.afterUpdateBeforeVerify(tx);
      }

      const finalEntsByPair = await this.verifyFinalEntitlementStateInTx(tx, organization.id);

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'ENTITLEMENT_OVERRIDE_UPDATED',
        targetType: 'ENTITLEMENT',
        targetId: updatedRow.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues,
        newValues: buildAuditEntitlementSnapshot(updatedRow),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return this.buildMutationResult({
        organization,
        currentSub,
        updatedRow,
        finalEntsByPair,
        snapshotEnabledKeys,
        nowMs,
      });
    });
  }

  async resetEntitlementToPlanBaseline(
    input: ResetOrganizationEntitlementInput
  ): Promise<AdminEntitlementMutationResultDto> {
    const pairKey = this.assertCanonicalPair(input.productKey, input.moduleKey);
    const trimmedReason = input.reason.trim();
    const now = input.now ? new Date(input.now.getTime()) : new Date();
    const nowMs = now.getTime();

    return await db.transaction(async (tx) => {
      const {
        organization,
        currentSub,
        entitlementsByPair,
        snapshotEnabledKeys,
      } = await this.lockAndVerifyOrgEntitlementsState(tx, input.organizationId);

      const target = entitlementsByPair.get(pairKey);
      if (!target) {
        throw new SubscriptionIntegrityError(
          'Organization subscription state failed integrity verification.'
        );
      }

      if (target.source === 'PLAN' || target.source === 'TRIAL') {
        throw new ConflictError(
          `Entitlement "${pairKey}" is already at subscription "${target.source}" baseline`
        );
      }

      const restoredSource = currentSub.billingCycle === 'TRIAL' ? 'TRIAL' : 'PLAN';
      const restoredEnabled = snapshotEnabledKeys.has(pairKey);
      const oldValues = buildAuditEntitlementSnapshot(target);

      const [updatedRow] = await tx
        .update(organizationEntitlements)
        .set({
          isEnabled: restoredEnabled,
          source: restoredSource,
          overrideReason: null,
          updatedByUserId: input.actor.userId,
          updatedAt: now,
        })
        .where(eq(organizationEntitlements.id, target.id))
        .returning();

      if (input.hooks?.afterUpdateBeforeVerify) {
        await input.hooks.afterUpdateBeforeVerify(tx);
      }

      const finalEntsByPair = await this.verifyFinalEntitlementStateInTx(tx, organization.id);

      await this.auditService.record(tx, {
        actor: input.actor,
        action: 'ENTITLEMENT_REVERTED_TO_PLAN',
        targetType: 'ENTITLEMENT',
        targetId: updatedRow.id,
        targetOrganizationId: organization.id,
        reason: trimmedReason,
        correlationId: input.correlationId ?? null,
        oldValues,
        newValues: buildAuditEntitlementSnapshot(updatedRow),
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      return this.buildMutationResult({
        organization,
        currentSub,
        updatedRow,
        finalEntsByPair,
        snapshotEnabledKeys,
        nowMs,
      });
    });
  }
}

export const platformEntitlementAdminService = new PlatformEntitlementAdminService();
