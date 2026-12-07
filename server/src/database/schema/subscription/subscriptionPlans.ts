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

export const supportedCurrencyAllowlist = [
  'USD',
  'INR',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'AUD',
  'CAD',
] as const;
export type SupportedCurrency = (typeof supportedCurrencyAllowlist)[number];

export const productKeyEnum = ['ERP', 'E-COMMERCE', 'WEBSITE'] as const;
export type ProductKey = (typeof productKeyEnum)[number];

export const moduleKeyEnum = [
  'sales',
  'crm',
  'purchase',
  'inventory',
  'hr',
  'ecommerce',
  'website',
] as const;
export type ModuleKey = (typeof moduleKeyEnum)[number];

export interface EntitlementPair {
  productKey: ProductKey;
  moduleKey: ModuleKey;
}

export const SUPPORTED_ENTITLEMENT_CATALOG: readonly EntitlementPair[] = [
  { productKey: 'ERP', moduleKey: 'sales' },
  { productKey: 'ERP', moduleKey: 'crm' },
  { productKey: 'ERP', moduleKey: 'purchase' },
  { productKey: 'ERP', moduleKey: 'inventory' },
  { productKey: 'ERP', moduleKey: 'hr' },
  { productKey: 'E-COMMERCE', moduleKey: 'ecommerce' },
  { productKey: 'WEBSITE', moduleKey: 'website' },
] as const;

export const ERP_MODULE_KEYS: readonly ModuleKey[] = [
  'sales',
  'crm',
  'purchase',
  'inventory',
  'hr',
] as const;

export const LEGACY_ACTIVE_ENTITLEMENTS: readonly EntitlementPair[] = [
  { productKey: 'ERP', moduleKey: 'sales' },
  { productKey: 'ERP', moduleKey: 'crm' },
  { productKey: 'ERP', moduleKey: 'purchase' },
  { productKey: 'ERP', moduleKey: 'inventory' },
  { productKey: 'ERP', moduleKey: 'hr' },
] as const;

export function isValidProductModulePair(productKey: string, moduleKey: string): boolean {
  return SUPPORTED_ENTITLEMENT_CATALOG.some(
    (item) => item.productKey === productKey && item.moduleKey === moduleKey
  );
}

export const subscriptionPlans = pgTable(
  'subscription_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    currency: text('currency').notNull(),
    priceMonthlyCents: integer('price_monthly_cents').default(0).notNull(),
    priceYearlyCents: integer('price_yearly_cents').default(0).notNull(),
    trialDays: integer('trial_days').default(0).notNull(),
    defaultEntitlements: jsonb('default_entitlements').$type<EntitlementPair[]>().notNull(),
    limits: jsonb('limits').$type<Record<string, unknown>>().default({}).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    isDefaultTrial: boolean('is_default_trial').default(false).notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    codeIdx: index('sub_plans_code_idx').on(table.code),
    singleDefaultTrialIdx: uniqueIndex('sub_plans_single_default_trial_idx')
      .on(table.isDefaultTrial)
      .where(sql`${table.isDefaultTrial} = true`),
    currencyCheck: check(
      'sub_plans_currency_check',
      sql`${table.currency} IN ('USD', 'INR', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD')`
    ),
    nonNegCheck: check(
      'sub_plans_nonneg_check',
      sql`${table.trialDays} >= 0 AND ${table.priceMonthlyCents} >= 0 AND ${table.priceYearlyCents} >= 0`
    ),
  })
);

export type SubscriptionPlanEntity = typeof subscriptionPlans.$inferSelect;
export type NewSubscriptionPlanEntity = typeof subscriptionPlans.$inferInsert;
