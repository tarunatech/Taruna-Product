import { extractApiError, type ExtractedApiError } from '../../../utils/apiError';
import type {
  DiscoverableUserOrganization,
  MemberWorkspaceEntitlementsDto,
  TenantEntitlementSummaryDto,
  TenantRecoveryEffectiveState,
  TenantSubscriptionHistoryQuery,
  TenantSubscriptionRecoveryDto,
} from '../types/platform.types';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DEFAULT_TENANT_HISTORY_PAGE_SIZE = 10;
export const MAX_TENANT_HISTORY_PAGE_SIZE = 50;

export const tenantSubscriptionKeys = {
  discoverableOrganizations: () => ['tenant', 'organizations', 'discoverable'] as const,
  meEntitlements: (organizationId: string) => ['me', 'entitlements', organizationId] as const,
  subscriptionSummary: (organizationId: string) =>
    ['tenant', 'subscription', organizationId] as const,
  subscriptionHistory: (organizationId: string, page = 1, limit = DEFAULT_TENANT_HISTORY_PAGE_SIZE) =>
    ['tenant', 'subscription-history', organizationId, page, limit] as const,
};

export interface TenantEntitlementDisplayMeta {
  productKey: 'ERP' | 'E-COMMERCE' | 'WEBSITE';
  moduleKey: string;
  groupLabel: 'ERP' | 'Standalone Products';
  productLabel: string;
  moduleLabel: string;
}

export const TENANT_CANONICAL_ENTITLEMENT_DISPLAY: readonly TenantEntitlementDisplayMeta[] = [
  { productKey: 'ERP', moduleKey: 'sales', groupLabel: 'ERP', productLabel: 'ERP', moduleLabel: 'Sales' },
  { productKey: 'ERP', moduleKey: 'crm', groupLabel: 'ERP', productLabel: 'ERP', moduleLabel: 'CRM' },
  { productKey: 'ERP', moduleKey: 'purchase', groupLabel: 'ERP', productLabel: 'ERP', moduleLabel: 'Purchase' },
  { productKey: 'ERP', moduleKey: 'inventory', groupLabel: 'ERP', productLabel: 'ERP', moduleLabel: 'Inventory' },
  { productKey: 'ERP', moduleKey: 'hr', groupLabel: 'ERP', productLabel: 'ERP', moduleLabel: 'HR' },
  {
    productKey: 'E-COMMERCE',
    moduleKey: 'ecommerce',
    groupLabel: 'Standalone Products',
    productLabel: 'E-commerce',
    moduleLabel: 'E-commerce',
  },
  {
    productKey: 'WEBSITE',
    moduleKey: 'website',
    groupLabel: 'Standalone Products',
    productLabel: 'Website',
    moduleLabel: 'Website',
  },
] as const;

export type ClassifiedSubscriptionErrorKind =
  | 'FORBIDDEN_NOT_OWNER'
  | 'INTEGRITY_ERROR'
  | 'TRANSIENT_ERROR';

export interface ClassifiedSubscriptionError {
  kind: ClassifiedSubscriptionErrorKind;
  parsed: ExtractedApiError;
}

export interface RecoveryBannerPresentation {
  variant: 'success' | 'info' | 'warning' | 'error';
  stateLabel: string;
  headline: string;
  workspaceAccessLabel: string;
  enforcementNote: string | null;
  supportInstruction: string | null;
}

export function isValidTenantOrgId(organizationId?: string | null): organizationId is string {
  return Boolean(organizationId && UUID_REGEX.test(organizationId.trim()));
}

export type EntitlementQueryStatus =
  | 'missing_context'
  | 'initial_loading'
  | 'error'
  | 'resolved';

export interface EntitlementQueryStateInput {
  hasContext: boolean;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  hasData: boolean;
}

export function resolveEntitlementQueryViewState(
  input: EntitlementQueryStateInput
): EntitlementQueryStatus {
  if (!input.hasContext) {
    return 'missing_context';
  }
  if (input.hasData) {
    return 'resolved';
  }
  if (input.isError && !input.isFetching) {
    return 'error';
  }
  if (input.isLoading || input.isFetching) {
    return 'initial_loading';
  }
  return input.isError ? 'error' : 'missing_context';
}

export type RequireModuleAccessDecision =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'allow' }
  | { status: 'blocked'; reason: 'missing_context' | 'subscription_blocked' | 'module_disabled' };

export function evaluateRequireModuleAccess(params: {
  queryStatus: EntitlementQueryStatus;
  entitlements?: MemberWorkspaceEntitlementsDto | null;
  productKey: string;
  moduleKey: string;
}): RequireModuleAccessDecision {
  const { queryStatus, entitlements, productKey, moduleKey } = params;

  if (queryStatus === 'initial_loading') {
    return { status: 'loading' };
  }
  if (queryStatus === 'error') {
    return { status: 'error' };
  }
  if (queryStatus === 'missing_context' || !entitlements) {
    return { status: 'blocked', reason: 'missing_context' };
  }

  const matched = entitlements.modules.find(
    (m) => m.productKey === productKey && m.moduleKey === moduleKey
  );

  if (!matched || !matched.isEnabled) {
    return { status: 'blocked', reason: 'module_disabled' };
  }

  if (entitlements.enforcementEnabled) {
    if (!entitlements.workspaceAccessible || !matched.isAccessible) {
      return { status: 'blocked', reason: 'subscription_blocked' };
    }
    return { status: 'allow' };
  }

  if (!entitlements.workspaceAccessible) {
    return { status: 'blocked', reason: 'subscription_blocked' };
  }

  return { status: 'allow' };
}

export function buildTenantSubscriptionHistoryParams(
  query: TenantSubscriptionHistoryQuery = {}
): { page: number; limit: number } {
  const rawPage = Number(query.page ?? 1);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.trunc(rawPage) : 1;

  const rawLimit = Number(query.limit ?? DEFAULT_TENANT_HISTORY_PAGE_SIZE);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(MAX_TENANT_HISTORY_PAGE_SIZE, Math.max(1, Math.trunc(rawLimit)))
    : DEFAULT_TENANT_HISTORY_PAGE_SIZE;

  return { page, limit };
}

/**
 * Selects an organization ID for viewing subscription/recovery state without modifying `active_org_id`.
 * Handles disappearing organizations and active vs suspended workspaces cleanly.
 */
export function resolveSelectedSubscriptionOrgId(params: {
  discoverableOrgs: DiscoverableUserOrganization[];
  activeOrgId: string | null;
  currentSelectedOrgId: string | null;
}): string | null {
  const { discoverableOrgs, activeOrgId, currentSelectedOrgId } = params;
  if (discoverableOrgs.length === 0) {
    return null;
  }

  if (currentSelectedOrgId && discoverableOrgs.some((o) => o.id === currentSelectedOrgId)) {
    return currentSelectedOrgId;
  }

  if (activeOrgId && discoverableOrgs.some((o) => o.id === activeOrgId)) {
    return activeOrgId;
  }

  return discoverableOrgs[0].id;
}

/**
 * Determines Sidebar visibility for Tenant Subscription & Billing.
 * Backend `includeSuspended=true` only returns suspended orgs where the authenticated user holds
 * exact `owner` role slug, ensuring suspended Owners see recovery nav even when `/me/permissions` returns 403.
 */
export function shouldShowTenantSubscriptionNav(params: {
  isOwner: boolean;
  discoverableOrgs?: DiscoverableUserOrganization[];
}): boolean {
  if (params.isOwner) {
    return true;
  }
  return Boolean(params.discoverableOrgs?.some((org) => org.status === 'SUSPENDED'));
}

export function classifySubscriptionSummaryError(error: unknown): ClassifiedSubscriptionError {
  const parsed = extractApiError(error, 'Failed to load organization subscription details.');
  if (parsed.statusCode === 403) {
    return { kind: 'FORBIDDEN_NOT_OWNER', parsed };
  }
  if (parsed.code === 'SUBSCRIPTION_INTEGRITY_ERROR') {
    return { kind: 'INTEGRITY_ERROR', parsed };
  }
  return { kind: 'TRANSIENT_ERROR', parsed };
}

export function getTenantEntitlementDisplay(
  row: Pick<TenantEntitlementSummaryDto, 'productKey' | 'moduleKey'>
): TenantEntitlementDisplayMeta {
  const match = TENANT_CANONICAL_ENTITLEMENT_DISPLAY.find(
    (entry) => entry.productKey === row.productKey && entry.moduleKey === row.moduleKey
  );
  if (match) {
    return match;
  }

  return {
    productKey: (row.productKey as 'ERP' | 'E-COMMERCE' | 'WEBSITE') || 'ERP',
    moduleKey: row.moduleKey,
    groupLabel: row.productKey === 'ERP' ? 'ERP' : 'Standalone Products',
    productLabel: row.productKey,
    moduleLabel: row.moduleKey,
  };
}

const RECOVERY_STATE_LABELS: Record<TenantRecoveryEffectiveState, string> = {
  TRIALING: 'Trial Active',
  ACTIVE: 'Subscription Active',
  EXPIRED: 'Subscription Expired',
  CANCELLED: 'Subscription Cancelled',
  SUBSCRIPTION_SUSPENDED: 'Subscription Suspended',
  ORGANIZATION_SUSPENDED: 'Organization Suspended',
  MISSING: 'Subscription Required',
};

export function getTenantRecoveryPresentation(
  recovery: TenantSubscriptionRecoveryDto,
  enforcementEnabled: boolean
): RecoveryBannerPresentation {
  const stateLabel = RECOVERY_STATE_LABELS[recovery.effectiveState] || recovery.effectiveState;

  let variant: RecoveryBannerPresentation['variant'] = 'info';
  if (recovery.effectiveState === 'ORGANIZATION_SUSPENDED' || recovery.effectiveState === 'SUBSCRIPTION_SUSPENDED' || recovery.effectiveState === 'CANCELLED') {
    variant = 'error';
  } else if (
    recovery.effectiveState === 'EXPIRED' ||
    recovery.effectiveState === 'MISSING' ||
    recovery.isScheduledForCancellation
  ) {
    variant = 'warning';
  } else if (recovery.effectiveState === 'ACTIVE') {
    variant = 'success';
  } else if (recovery.effectiveState === 'TRIALING') {
    variant = 'info';
  }

  const workspaceAccessLabel = recovery.canAccessWorkspace
    ? recovery.isScheduledForCancellation
      ? 'Workspace Access Active (Until Scheduled End Date)'
      : 'Workspace Access Enabled'
    : recovery.effectiveState === 'ORGANIZATION_SUSPENDED' || enforcementEnabled
      ? 'Workspace Access Restricted'
      : 'Subscription Access Inactive (Enforcement Currently Informational)';

  const enforcementNote = !enforcementEnabled
    ? recovery.effectiveState === 'ORGANIZATION_SUSPENDED'
      ? 'Subscription enforcement is currently informational (`SUBSCRIPTION_ENFORCEMENT_ENABLED=false`), though organization operational suspension independently restricts normal workspace endpoints.'
      : 'Subscription enforcement is currently disabled (`SUBSCRIPTION_ENFORCEMENT_ENABLED=false`); subscription state and module entitlements shown here are informational until enforcement is enabled.'
    : null;

  const supportInstruction = recovery.requiresPlatformAdminSupport
    ? 'Platform Owner / Platform Support assistance is required to update subscription or organization status. Self-service reactivation is not available.'
    : !recovery.canAccessWorkspace || recovery.isScheduledForCancellation
      ? 'Contact your Platform Administrator or billing support to arrange renewal or a plan change.'
      : null;

  return {
    variant,
    stateLabel,
    headline: stateLabel,
    workspaceAccessLabel,
    enforcementNote,
    supportInstruction,
  };
}
