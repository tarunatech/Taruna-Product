import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  boolean,
  timestamp,
  uuid,
  check,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';
import { productKeyEnum, moduleKeyEnum } from './subscriptionPlans';

export const entitlementSourceEnum = ['PLAN', 'TRIAL', 'ADDON', 'MANUAL_OVERRIDE'] as const;
export type EntitlementSource = (typeof entitlementSourceEnum)[number];

export const organizationEntitlements = pgTable(
  'organization_entitlements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    productKey: text('product_key', { enum: productKeyEnum }).notNull(),
    moduleKey: text('module_key', { enum: moduleKeyEnum }).notNull(),
    isEnabled: boolean('is_enabled').default(false).notNull(),
    source: text('source', { enum: entitlementSourceEnum }).default('PLAN').notNull(),
    overrideReason: text('override_reason'),
    backfillBatchId: text('backfill_batch_id'),
    updatedByUserId: uuid('updated_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    uniqueOrgModIdx: uniqueIndex('org_entitlements_unique_mod_idx').on(
      table.organizationId,
      table.productKey,
      table.moduleKey
    ),
    orgIdx: index('org_entitlements_org_idx').on(table.organizationId),
    backfillBatchIdx: index('org_entitlements_backfill_batch_idx').on(table.backfillBatchId),
    sourceCheck: check(
      'org_entitlements_source_check',
      sql`${table.source} IN ('PLAN', 'TRIAL', 'ADDON', 'MANUAL_OVERRIDE')`
    ),
    productModuleCheck: check(
      'org_entitlements_product_module_check',
      sql`(${table.productKey} = 'ERP' AND ${table.moduleKey} IN ('sales', 'crm', 'purchase', 'inventory', 'hr')) OR (${table.productKey} = 'E-COMMERCE' AND ${table.moduleKey} = 'ecommerce') OR (${table.productKey} = 'WEBSITE' AND ${table.moduleKey} = 'website')`
    ),
  })
);

export type OrganizationEntitlementEntity = typeof organizationEntitlements.$inferSelect;
export type NewOrganizationEntitlementEntity = typeof organizationEntitlements.$inferInsert;
