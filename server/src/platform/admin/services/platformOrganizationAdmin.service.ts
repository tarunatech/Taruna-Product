import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizations,
  organizationEntitlements,
  organizationMemberships,
  organizationMembershipRoles,
  organizationSubscriptions,
  roles,
  users,
  OrganizationEntity,
  OrganizationEntitlementEntity,
  OrganizationStatus,
  OrganizationSubscriptionEntity,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../../../database/schema';
import { ConflictError, NotFoundError } from '../../../common/errors/HttpErrors';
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
  GlobalAuditLogItemDto,
  GlobalAuditService,
  globalAuditService,
} from './globalAudit.service';

export interface AdminOrgMemberSummaryDto {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  userStatus: string;
  membershipStatus: string;
  joinedAt: Date;
  roles: Array<{
    id: string;
    name: string;
    slug: string;
    isSystem: boolean;
  }>;
}

export interface AdminOrgSubscriptionSummaryDto {
  planCode: string;
  planName: string;
  billingCycle: string;
  currency: string;
  priceCents: number;
  status: string;
  effectiveStatus: EffectiveSubscriptionStatus;
  cancelAtPeriodEnd: boolean;
  trialStartsAt: Date | null;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancellationRequestedAt: Date | null;
  cancellationEffectiveAt: Date | null;
  createdAt: Date;
}

export interface AdminOrgSubscriptionHistoryItemDto {
  planCode: string;
  planName: string;
  billingCycle: string;
  currency: string;
  priceCents: number;
  status: string;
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
}

export interface AdminOrgEntitlementDto {
  id: string;
  productKey: string;
  moduleKey: string;
  isEnabled: boolean;
  source: string;
  overrideReason: string | null;
  updatedByUserId: string | null;
  updatedAt: Date;
  planDefaultEnabled: boolean | null;
}

export interface AdminOrgDetailDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    timezone: string;
    status: OrganizationStatus;
    createdAt: Date;
    updatedAt: Date;
  };
  membershipSummary: {
    totalMembers: number;
    activeMembers: number;
    owners: AdminOrgMemberSummaryDto[];
    members: AdminOrgMemberSummaryDto[];
  };
  subscriptionIntegrity: {
    status: 'VALID' | 'MISSING' | 'CORRUPT';
    valid: boolean;
    code: StandardErrorCode | null;
    message: string | null;
  };
  currentSubscription: AdminOrgSubscriptionSummaryDto | null;
  entitlements: AdminOrgEntitlementDto[];
  subscriptionHistory: AdminOrgSubscriptionHistoryItemDto[];
  recentAuditLogs: GlobalAuditLogItemDto[];
}

export interface UpdateOrganizationStatusInput {
  organizationId: string;
  status: OrganizationStatus;
  reason: string;
  actor: GlobalAuditActorInput;
  correlationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

function toHistoryDto(sub: OrganizationSubscriptionEntity): AdminOrgSubscriptionHistoryItemDto {
  return {
    planCode: sub.planCodeSnapshot,
    planName: sub.planNameSnapshot,
    billingCycle: sub.billingCycle,
    currency: sub.currencySnapshot,
    priceCents: sub.priceCentsSnapshot,
    status: sub.status,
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
  };
}

function mapPersistedEntitlementsDto(
  rows: OrganizationEntitlementEntity[],
  snapshotEnabledKeys: Set<string> | null
): AdminOrgEntitlementDto[] {
  const catalogOrder = new Map<string, number>(
    SUPPORTED_ENTITLEMENT_CATALOG.map((pair, idx) => [toEntitlementPairKey(pair), idx])
  );

  const sorted = [...rows].sort((a, b) => {
    const idxA = catalogOrder.get(toEntitlementPairKey(a)) ?? Number.MAX_SAFE_INTEGER;
    const idxB = catalogOrder.get(toEntitlementPairKey(b)) ?? Number.MAX_SAFE_INTEGER;
    if (idxA !== idxB) {
      return idxA - idxB;
    }
    return a.id.localeCompare(b.id);
  });

  return sorted.map((row) => ({
    id: row.id,
    productKey: row.productKey,
    moduleKey: row.moduleKey,
    isEnabled: row.isEnabled,
    source: row.source,
    overrideReason: row.overrideReason ?? null,
    updatedByUserId: row.updatedByUserId ?? null,
    updatedAt: row.updatedAt,
    planDefaultEnabled: snapshotEnabledKeys
      ? snapshotEnabledKeys.has(toEntitlementPairKey(row))
      : null,
  }));
}

export class PlatformOrganizationAdminService {
  constructor(private auditService: GlobalAuditService = globalAuditService) {}

  async getOrganizationDetail(organizationId: string): Promise<AdminOrgDetailDto> {
    const [org] = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        currency: organizations.currency,
        timezone: organizations.timezone,
        status: organizations.status,
        createdAt: organizations.createdAt,
        updatedAt: organizations.updatedAt,
      })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);

    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    const [membershipRows, roleAssignmentRows, subRows, persistedEntitlementRows, recentAuditResult] =
      await Promise.all([
        db
          .select({
            membershipId: organizationMemberships.id,
            membershipStatus: organizationMemberships.status,
            joinedAt: organizationMemberships.joinedAt,
            userId: users.id,
            email: users.email,
            firstName: users.firstName,
            lastName: users.lastName,
            userStatus: users.status,
          })
          .from(organizationMemberships)
          .innerJoin(users, eq(organizationMemberships.userId, users.id))
          .where(eq(organizationMemberships.organizationId, organizationId))
          .orderBy(organizationMemberships.joinedAt),
        db
          .select({
            membershipId: organizationMembershipRoles.membershipId,
            roleId: roles.id,
            roleName: roles.name,
            roleSlug: roles.slug,
            isSystem: roles.isSystem,
          })
          .from(organizationMembershipRoles)
          .innerJoin(
            organizationMemberships,
            eq(organizationMembershipRoles.membershipId, organizationMemberships.id)
          )
          .innerJoin(roles, eq(organizationMembershipRoles.roleId, roles.id))
          .where(eq(organizationMemberships.organizationId, organizationId)),
        db
          .select()
          .from(organizationSubscriptions)
          .where(eq(organizationSubscriptions.organizationId, organizationId))
          .orderBy(
            desc(organizationSubscriptions.isCurrent),
            desc(organizationSubscriptions.createdAt)
          ),
        db
          .select()
          .from(organizationEntitlements)
          .where(eq(organizationEntitlements.organizationId, organizationId)),
        this.auditService.list({
          targetOrganizationId: organizationId,
          page: 1,
          limit: 10,
        }),
      ]);

    const rolesByMembershipId = new Map<
      string,
      Array<{ id: string; name: string; slug: string; isSystem: boolean }>
    >();
    for (const assignment of roleAssignmentRows) {
      const existing = rolesByMembershipId.get(assignment.membershipId) || [];
      existing.push({
        id: assignment.roleId,
        name: assignment.roleName,
        slug: assignment.roleSlug,
        isSystem: assignment.isSystem,
      });
      rolesByMembershipId.set(assignment.membershipId, existing);
    }

    const members: AdminOrgMemberSummaryDto[] = membershipRows.map((row) => ({
      userId: row.userId,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      userStatus: row.userStatus,
      membershipStatus: row.membershipStatus,
      joinedAt: row.joinedAt,
      roles: rolesByMembershipId.get(row.membershipId) || [],
    }));

    const activeMembers = members.filter((m) => m.membershipStatus === 'ACTIVE');
    const owners = activeMembers.filter((m) => m.roles.some((r) => r.slug === 'owner'));

    const subscriptionHistory = subRows.map(toHistoryDto);

    if (subRows.length === 0) {
      return {
        organization: org,
        membershipSummary: {
          totalMembers: members.length,
          activeMembers: activeMembers.length,
          owners,
          members,
        },
        subscriptionIntegrity: {
          status: 'MISSING',
          valid: false,
          code: StandardErrorCode.SUBSCRIPTION_REQUIRED,
          message: 'No subscription record exists for this organization.',
        },
        currentSubscription: null,
        entitlements: mapPersistedEntitlementsDto(persistedEntitlementRows, null),
        subscriptionHistory,
        recentAuditLogs: recentAuditResult.items,
      };
    }

    try {
      const verified = await verifyPersistedOrganizationSubscriptionState(
        organizationId,
        subRows
      );
      const sub = verified.subscription;
      const statusDecision = evaluateEffectiveSubscriptionStatus(sub, Date.now());
      const snapshotEnabledKeys = parseAndValidateEntitlementPairs(
        sub.entitlementsSnapshot,
        `subscription ${sub.id} entitlements_snapshot`
      );
      const entitlements = mapPersistedEntitlementsDto(
        verified.entitlements,
        snapshotEnabledKeys
      );

      return {
        organization: org,
        membershipSummary: {
          totalMembers: members.length,
          activeMembers: activeMembers.length,
          owners,
          members,
        },
        subscriptionIntegrity: {
          status: 'VALID',
          valid: true,
          code: null,
          message: null,
        },
        currentSubscription: {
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
          createdAt: sub.createdAt,
        },
        entitlements,
        subscriptionHistory,
        recentAuditLogs: recentAuditResult.items,
      };
    } catch (err: any) {
      logger.error(
        '[PlatformOrganizationAdminService] Subscription integrity failure on organization detail',
        {
          organizationId,
          reason: err?.message || 'Subscription integrity check failed',
        }
      );

      return {
        organization: org,
        membershipSummary: {
          totalMembers: members.length,
          activeMembers: activeMembers.length,
          owners,
          members,
        },
        subscriptionIntegrity: {
          status: 'CORRUPT',
          valid: false,
          code: StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR,
          message: 'Organization subscription state failed integrity verification.',
        },
        currentSubscription: null,
        entitlements: mapPersistedEntitlementsDto(persistedEntitlementRows, null),
        subscriptionHistory,
        recentAuditLogs: recentAuditResult.items,
      };
    }
  }

  async updateOrganizationStatus(
    input: UpdateOrganizationStatusInput
  ): Promise<OrganizationEntity> {
    const { organizationId, status, reason, actor, correlationId, ipAddress, userAgent } = input;
    const trimmedReason = reason.trim();

    return await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`org_admin_status:${organizationId}`}))`
      );

      const lockRes = await tx.execute(
        sql`SELECT id, status FROM organizations WHERE id = ${organizationId} FOR UPDATE`
      );
      const lockedOrg = lockRes.rows?.[0] as
        | { id: string; status: OrganizationStatus }
        | undefined;

      if (!lockedOrg) {
        throw new NotFoundError('Organization not found');
      }

      if (lockedOrg.status === status) {
        throw new ConflictError(`Organization is already ${status}`);
      }

      const [updated] = await tx
        .update(organizations)
        .set({
          status,
          updatedAt: new Date(),
        })
        .where(eq(organizations.id, organizationId))
        .returning();

      if (!updated) {
        throw new NotFoundError('Organization not found');
      }

      await this.auditService.record(tx, {
        actor,
        action:
          status === 'SUSPENDED' ? 'ORGANIZATION_SUSPENDED' : 'ORGANIZATION_REACTIVATED',
        targetType: 'ORGANIZATION',
        targetId: updated.id,
        targetOrganizationId: updated.id,
        reason: trimmedReason,
        correlationId: correlationId ?? null,
        oldValues: { status: lockedOrg.status },
        newValues: { status: updated.status },
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });

      return updated;
    });
  }
}

export const platformOrganizationAdminService = new PlatformOrganizationAdminService();
