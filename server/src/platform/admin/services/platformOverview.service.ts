import { and, count, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizations,
  organizationSubscriptions,
  subscriptionPlans,
  users,
} from '../../../database/schema';
import { platformModuleRegistry } from '../../modules/registry/moduleRegistry';

export interface PlatformOverviewCurrencyMrrItem {
  currency: string;
  estimatedMonthlyCents: number;
  activePaidSubscriptionsCount: number;
}

export interface GlobalPlatformOverviewDto {
  totalOrganizations: number;
  activeOrganizations: number;
  suspendedOrganizations: number;
  totalUsers: number;
  platformOwnersCount: number;
  normalUsersCount: number;
  registeredModulesCount: number;
  subscriptions: {
    byStatus: {
      TRIALING: number;
      ACTIVE: number;
      EXPIRED: number;
      CANCELLED: number;
      SUSPENDED: number;
    };
    organizationsWithoutCurrent: number;
    trialsExpiringSoonCount: number;
    trialsExpiringWindowDays: number;
  };
  plans: {
    total: number;
    active: number;
    public: number;
  };
  estimatedContractMrrByCurrency: PlatformOverviewCurrencyMrrItem[];
  generatedAt: string;
}

const TRIAL_EXPIRY_WINDOW_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function buildEffectiveStatusCaseSql(nowIso: string) {
  return sql<string>`
    CASE
      WHEN ${organizationSubscriptions.status} = 'SUSPENDED' THEN 'SUSPENDED'
      WHEN ${organizationSubscriptions.status} = 'CANCELLED' THEN 'CANCELLED'
      WHEN ${organizationSubscriptions.status} = 'EXPIRED' THEN 'EXPIRED'
      WHEN ${organizationSubscriptions.status} = 'TRIALING' THEN
        CASE
          WHEN ${organizationSubscriptions.cancelAtPeriodEnd} = true
            AND ${organizationSubscriptions.cancellationEffectiveAt} IS NOT NULL
            AND ${nowIso}::timestamp >= ${organizationSubscriptions.cancellationEffectiveAt}
            AND (
              ${organizationSubscriptions.trialEndsAt} IS NULL
              OR ${organizationSubscriptions.cancellationEffectiveAt} <= ${organizationSubscriptions.trialEndsAt}
            )
            THEN 'CANCELLED'
          WHEN ${organizationSubscriptions.trialEndsAt} IS NOT NULL
            AND ${nowIso}::timestamp >= ${organizationSubscriptions.trialEndsAt}
            THEN 'EXPIRED'
          ELSE 'TRIALING'
        END
      WHEN ${organizationSubscriptions.status} = 'ACTIVE' THEN
        CASE
          WHEN ${organizationSubscriptions.cancelAtPeriodEnd} = true
            AND ${organizationSubscriptions.cancellationEffectiveAt} IS NOT NULL
            AND ${nowIso}::timestamp >= ${organizationSubscriptions.cancellationEffectiveAt}
            AND (
              ${organizationSubscriptions.currentPeriodEnd} IS NULL
              OR ${organizationSubscriptions.cancellationEffectiveAt} <= ${organizationSubscriptions.currentPeriodEnd}
            )
            THEN 'CANCELLED'
          WHEN ${organizationSubscriptions.currentPeriodEnd} IS NOT NULL
            AND ${nowIso}::timestamp >= ${organizationSubscriptions.currentPeriodEnd}
            THEN 'EXPIRED'
          ELSE 'ACTIVE'
        END
      ELSE ${organizationSubscriptions.status}
    END
  `;
}

export class PlatformOverviewService {
  constructor(private database = db) {}

  async getOverview(options: { now?: Date } = {}): Promise<GlobalPlatformOverviewDto> {
    const now = options.now ? new Date(options.now.getTime()) : new Date();
    const nowIso = now.toISOString();
    const expiringUpperIso = new Date(
      now.getTime() + TRIAL_EXPIRY_WINDOW_DAYS * MS_PER_DAY
    ).toISOString();

    const effectiveStatusExpr = buildEffectiveStatusCaseSql(nowIso);

    const activePaidCondition = and(
      eq(organizationSubscriptions.isCurrent, true),
      eq(organizations.status, 'ACTIVE'),
      eq(organizationSubscriptions.status, 'ACTIVE'),
      sql`${organizationSubscriptions.billingCycle} IN ('MONTHLY', 'YEARLY')`,
      sql`${organizationSubscriptions.priceCentsSnapshot} > 0`,
      sql`NOT (
        ${organizationSubscriptions.cancelAtPeriodEnd} = true
        AND ${organizationSubscriptions.cancellationEffectiveAt} IS NOT NULL
        AND ${nowIso}::timestamp >= ${organizationSubscriptions.cancellationEffectiveAt}
        AND (
          ${organizationSubscriptions.currentPeriodEnd} IS NULL
          OR ${organizationSubscriptions.cancellationEffectiveAt} <= ${organizationSubscriptions.currentPeriodEnd}
        )
      )`,
      sql`(
        ${organizationSubscriptions.currentPeriodEnd} IS NULL
        OR ${nowIso}::timestamp < ${organizationSubscriptions.currentPeriodEnd}
      )`
    );

    const [
      [orgStats],
      [userStats],
      [planStats],
      [missingSubStats],
      [subSummaryStats],
      mrrRows,
    ] = await Promise.all([
      this.database
        .select({
          totalOrganizations: count(),
          activeOrganizations: sql<number>`count(*) filter (where ${organizations.status} = 'ACTIVE')::int`,
          suspendedOrganizations: sql<number>`count(*) filter (where ${organizations.status} = 'SUSPENDED')::int`,
        })
        .from(organizations),

      this.database
        .select({
          totalUsers: count(),
          platformOwnersCount: sql<number>`count(*) filter (where ${users.platformRole} = 'PLATFORM_OWNER')::int`,
          normalUsersCount: sql<number>`count(*) filter (where ${users.platformRole} <> 'PLATFORM_OWNER')::int`,
        })
        .from(users),

      this.database
        .select({
          total: count(),
          active: sql<number>`count(*) filter (where ${subscriptionPlans.isActive} = true)::int`,
          publicCount: sql<number>`count(*) filter (where ${subscriptionPlans.isPublic} = true)::int`,
        })
        .from(subscriptionPlans),

      this.database
        .select({
          organizationsWithoutCurrent: count(),
        })
        .from(organizations)
        .leftJoin(
          organizationSubscriptions,
          and(
            eq(organizationSubscriptions.organizationId, organizations.id),
            eq(organizationSubscriptions.isCurrent, true)
          )
        )
        .where(isNull(organizationSubscriptions.id)),

      this.database
        .select({
          trialing: sql<number>`count(*) filter (where ${effectiveStatusExpr} = 'TRIALING')::int`,
          active: sql<number>`count(*) filter (where ${effectiveStatusExpr} = 'ACTIVE')::int`,
          expired: sql<number>`count(*) filter (where ${effectiveStatusExpr} = 'EXPIRED')::int`,
          cancelled: sql<number>`count(*) filter (where ${effectiveStatusExpr} = 'CANCELLED')::int`,
          suspended: sql<number>`count(*) filter (where ${effectiveStatusExpr} = 'SUSPENDED')::int`,
          trialsExpiringSoonCount: sql<number>`count(*) filter (
            where ${effectiveStatusExpr} = 'TRIALING'
              and ${organizations.status} = 'ACTIVE'
              and ${organizationSubscriptions.trialEndsAt} is not null
              and ${organizationSubscriptions.trialEndsAt} > ${nowIso}::timestamp
              and ${organizationSubscriptions.trialEndsAt} <= ${expiringUpperIso}::timestamp
          )::int`,
        })
        .from(organizationSubscriptions)
        .innerJoin(
          organizations,
          eq(organizations.id, organizationSubscriptions.organizationId)
        )
        .where(eq(organizationSubscriptions.isCurrent, true)),

      this.database
        .select({
          currency: organizationSubscriptions.currencySnapshot,
          estimatedMonthlyCents: sql<number>`ROUND(SUM(
            CASE
              WHEN ${organizationSubscriptions.billingCycle} = 'MONTHLY'
                THEN ${organizationSubscriptions.priceCentsSnapshot}::numeric
              WHEN ${organizationSubscriptions.billingCycle} = 'YEARLY'
                THEN ${organizationSubscriptions.priceCentsSnapshot}::numeric / 12.0
              ELSE 0
            END
          ))::bigint`,
          activePaidSubscriptionsCount: count(),
        })
        .from(organizationSubscriptions)
        .innerJoin(
          organizations,
          eq(organizations.id, organizationSubscriptions.organizationId)
        )
        .where(activePaidCondition)
        .groupBy(organizationSubscriptions.currencySnapshot)
        .orderBy(organizationSubscriptions.currencySnapshot),
    ]);

    const modules = platformModuleRegistry.listStatuses();

    return {
      totalOrganizations: Number(orgStats?.totalOrganizations || 0),
      activeOrganizations: Number(orgStats?.activeOrganizations || 0),
      suspendedOrganizations: Number(orgStats?.suspendedOrganizations || 0),
      totalUsers: Number(userStats?.totalUsers || 0),
      platformOwnersCount: Number(userStats?.platformOwnersCount || 0),
      normalUsersCount: Number(userStats?.normalUsersCount || 0),
      registeredModulesCount: modules.length,
      subscriptions: {
        byStatus: {
          TRIALING: Number(subSummaryStats?.trialing || 0),
          ACTIVE: Number(subSummaryStats?.active || 0),
          EXPIRED: Number(subSummaryStats?.expired || 0),
          CANCELLED: Number(subSummaryStats?.cancelled || 0),
          SUSPENDED: Number(subSummaryStats?.suspended || 0),
        },
        organizationsWithoutCurrent: Number(missingSubStats?.organizationsWithoutCurrent || 0),
        trialsExpiringSoonCount: Number(subSummaryStats?.trialsExpiringSoonCount || 0),
        trialsExpiringWindowDays: TRIAL_EXPIRY_WINDOW_DAYS,
      },
      plans: {
        total: Number(planStats?.total || 0),
        active: Number(planStats?.active || 0),
        public: Number(planStats?.publicCount || 0),
      },
      estimatedContractMrrByCurrency: mrrRows.map((row) => ({
        currency: row.currency,
        estimatedMonthlyCents: Number(row.estimatedMonthlyCents || 0),
        activePaidSubscriptionsCount: Number(row.activePaidSubscriptionsCount || 0),
      })),
      generatedAt: nowIso,
    };
  }
}

export const platformOverviewService = new PlatformOverviewService();
