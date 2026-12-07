import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  uuid,
  jsonb,
  check,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';
import { subscriptionPlans, EntitlementPair } from './subscriptionPlans';

export const subscriptionStatusEnum = [
  'TRIALING',
  'ACTIVE',
  'EXPIRED',
  'CANCELLED',
  'SUSPENDED',
] as const;
export type SubscriptionStatus = (typeof subscriptionStatusEnum)[number];

export const preSuspensionStatusEnum = ['TRIALING', 'ACTIVE'] as const;
export type PreSuspensionStatus = (typeof preSuspensionStatusEnum)[number];

export const billingCycleEnum = ['TRIAL', 'MONTHLY', 'YEARLY', 'LEGACY'] as const;
export type BillingCycle = (typeof billingCycleEnum)[number];

export const organizationSubscriptions = pgTable(
  'organization_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'restrict' })
      .notNull(),
    planId: uuid('plan_id')
      .references(() => subscriptionPlans.id, { onDelete: 'restrict' })
      .notNull(),
    planCodeSnapshot: text('plan_code_snapshot').notNull(),
    planNameSnapshot: text('plan_name_snapshot').notNull(),
    billingCycle: text('billing_cycle', { enum: billingCycleEnum }).notNull(),
    currencySnapshot: text('currency_snapshot').notNull(),
    priceCentsSnapshot: integer('price_cents_snapshot').default(0).notNull(),
    trialDaysSnapshot: integer('trial_days_snapshot').default(0).notNull(),
    entitlementsSnapshot: jsonb('entitlements_snapshot').$type<EntitlementPair[]>().notNull(),
    status: text('status', { enum: subscriptionStatusEnum }).notNull(),
    preSuspensionStatus: text('pre_suspension_status', { enum: preSuspensionStatusEnum }),
    isCurrent: boolean('is_current').default(true).notNull(),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').default(false).notNull(),
    trialStartsAt: timestamp('trial_starts_at'),
    trialEndsAt: timestamp('trial_ends_at'),
    currentPeriodStart: timestamp('current_period_start'),
    currentPeriodEnd: timestamp('current_period_end'),
    cancellationRequestedAt: timestamp('cancellation_requested_at'),
    cancellationEffectiveAt: timestamp('cancellation_effective_at'),
    endedAt: timestamp('ended_at'),
    suspendedAt: timestamp('suspended_at'),
    supersededAt: timestamp('superseded_at'),
    cancellationReason: text('cancellation_reason'),
    suspensionReason: text('suspension_reason'),
    backfillBatchId: text('backfill_batch_id'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    singleCurrentUniqueIdx: uniqueIndex('org_subs_single_current_unique_idx')
      .on(table.organizationId)
      .where(sql`${table.isCurrent} = true`),
    orgCreatedIdx: index('org_subs_org_created_idx').on(table.organizationId, table.createdAt),
    statusIdx: index('org_subs_status_idx').on(table.status),
    planIdx: index('org_subs_plan_idx').on(table.planId),
    backfillBatchIdx: index('org_subs_backfill_batch_idx').on(table.backfillBatchId),
    statusCheck: check(
      'org_subs_status_check',
      sql`${table.status} IN ('TRIALING', 'ACTIVE', 'EXPIRED', 'CANCELLED', 'SUSPENDED')`
    ),
    preSuspStatusCheck: check(
      'org_subs_pre_susp_check',
      sql`${table.preSuspensionStatus} IS NULL OR ${table.preSuspensionStatus} IN ('TRIALING', 'ACTIVE')`
    ),
    cycleCheck: check(
      'org_subs_cycle_check',
      sql`${table.billingCycle} IN ('TRIAL', 'MONTHLY', 'YEARLY', 'LEGACY')`
    ),
    currencyCheck: check(
      'org_subs_currency_check',
      sql`${table.currencySnapshot} IN ('USD', 'INR', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD')`
    ),
    nonNegCheck: check(
      'org_subs_nonneg_check',
      sql`${table.priceCentsSnapshot} >= 0 AND ${table.trialDaysSnapshot} >= 0`
    ),
    trialWindowCheck: check(
      'org_subs_trial_window_check',
      sql`${table.trialEndsAt} IS NULL OR ${table.trialStartsAt} IS NULL OR ${table.trialEndsAt} >= ${table.trialStartsAt}`
    ),
    periodWindowCheck: check(
      'org_subs_period_window_check',
      sql`${table.currentPeriodEnd} IS NULL OR ${table.currentPeriodStart} IS NULL OR ${table.currentPeriodEnd} >= ${table.currentPeriodStart}`
    ),
    historicalImmutabilityCheck: check(
      'org_subs_historical_immut_check',
      sql`${table.isCurrent} = true OR (${table.supersededAt} IS NOT NULL AND ${table.endedAt} IS NOT NULL)`
    ),
  })
);

export type OrganizationSubscriptionEntity = typeof organizationSubscriptions.$inferSelect;
export type NewOrganizationSubscriptionEntity = typeof organizationSubscriptions.$inferInsert;
