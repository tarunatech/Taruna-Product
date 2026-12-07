import { AnyColumn, sql } from 'drizzle-orm';
import {
  EffectiveSubscriptionStatus,
} from '../../platform/subscriptions/subscriptionEvaluator.service';
import {
  MemberModuleEntitlementDto,
  MemberWorkspaceEntitlementsDto,
} from '../../platform/subscriptions/subscriptionSummary.service';
import { SYSTEM_ROLE_SLUGS } from '../../platform/rbac/systemRoles';

export type SummarySectionAvailability =
  | 'available'
  | 'workspace_restricted'
  | 'module_disabled'
  | 'permission_denied';

export interface SummarySection<T> {
  availability: SummarySectionAvailability;
  isAccessible: boolean;
  metrics: T | null;
}

export interface ModuleSummaryAccessMetadata {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: EffectiveSubscriptionStatus;
  moduleAccessible: boolean;
}

const ASCII_CURRENCY_REGEX_LITERAL = sql.raw(
  `'^[ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz]{3}$'`
);

/**
 * Normalizes currency codes in SQL: NULL, blank, or non-3-ASCII-letter strings map to 'UNKNOWN'.
 */
export function normalizedCurrencySql(currencyColumn: AnyColumn) {
  return sql<string>`
    CASE
      WHEN ${currencyColumn} IS NULL
        OR TRIM(${currencyColumn}) = ''
        OR TRIM(${currencyColumn}) !~ ${ASCII_CURRENCY_REGEX_LITERAL}
        THEN 'UNKNOWN'
      ELSE UPPER(TRIM(${currencyColumn}))
    END
  `;
}

/**
 * Resolves scalar amount only when 0 or 1 distinct currencies exist; returns null when mixed.
 */
export function resolveSingleCurrencyScalar<T>(
  buckets: T[],
  pickAmount: (bucket: T) => number
): { hasMixedCurrencies: boolean; scalar: number | null } {
  if (buckets.length === 0) {
    return { hasMixedCurrencies: false, scalar: 0 };
  }
  if (buckets.length === 1) {
    return { hasMixedCurrencies: false, scalar: pickAmount(buckets[0]) };
  }
  return { hasMixedCurrencies: true, scalar: null };
}

export function isModuleAccessibleInEntitlements(
  entitlements: MemberWorkspaceEntitlementsDto,
  productKey: string,
  moduleKey: string
): boolean {
  if (!entitlements.workspaceAccessible) {
    return false;
  }
  const matched = entitlements.modules.find(
    (mod: MemberModuleEntitlementDto) =>
      mod.productKey === productKey && mod.moduleKey === moduleKey
  );
  return Boolean(matched && matched.isAccessible);
}

export function resolveTenantPermissionsContext(context: {
  roleSlugs?: string[];
  permissions?: string[];
}): { isOwner: boolean; permissionSet: Set<string> } {
  const roleSlugs = context.roleSlugs ?? [];
  const isOwner = roleSlugs.some((slug) => slug === SYSTEM_ROLE_SLUGS.OWNER);
  const permissionSet = new Set(context.permissions ?? []);
  return { isOwner, permissionSet };
}

export function hasTenantPermission(
  isOwner: boolean,
  permissionSet: Set<string>,
  permissionKey: string
): boolean {
  return isOwner || permissionSet.has(permissionKey);
}

export function buildUnavailableSection<T>(
  workspaceAccessible: boolean,
  moduleAccessible: boolean
): SummarySection<T> {
  if (!workspaceAccessible) {
    return { availability: 'workspace_restricted', isAccessible: false, metrics: null };
  }
  if (!moduleAccessible) {
    return { availability: 'module_disabled', isAccessible: false, metrics: null };
  }
  return { availability: 'permission_denied', isAccessible: false, metrics: null };
}

export async function resolveSection<T>(params: {
  workspaceAccessible: boolean;
  moduleAccessible: boolean;
  hasPermission: boolean;
  fetchMetrics: () => Promise<T>;
}): Promise<SummarySection<T>> {
  if (!params.workspaceAccessible || !params.moduleAccessible || !params.hasPermission) {
    return buildUnavailableSection<T>(params.workspaceAccessible, params.moduleAccessible);
  }
  const metrics = await params.fetchMetrics();
  return {
    availability: 'available',
    isAccessible: true,
    metrics,
  };
}
