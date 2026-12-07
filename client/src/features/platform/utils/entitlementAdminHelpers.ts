import type {
  AdminEntitlementMutationResultDto,
  AdminOrgEntitlementDto,
  EffectiveSubscriptionStatus,
  OverrideOrganizationEntitlementInput,
  PlanEntitlementPair,
  PlatformOrganizationStatus,
  ResetOrganizationEntitlementInput,
  SubscriptionIntegrityStatus,
} from '../types/platformAdmin.types';
import { CANONICAL_ENTITLEMENT_CATALOG } from './planAdminHelpers';
import { platformAdminKeys } from './platformAdminKeys';

export interface OverrideEntitlementBody {
  productKey: string;
  moduleKey: string;
  isEnabled: boolean;
  reason: string;
}

export interface ResetEntitlementBody {
  productKey: string;
  moduleKey: string;
  reason: string;
}

export interface EntitlementRowActionAvailability {
  isIntegrityValid: boolean;
  canSetEnabled: boolean;
  canSetDisabled: boolean;
  canReset: boolean;
}

export interface EntitlementMutationOutcome {
  successMessage: string;
  accessWarning: string | null;
}

function toEntitlementPairKey(pair: Pick<PlanEntitlementPair, 'productKey' | 'moduleKey'>): string {
  return `${pair.productKey}:${pair.moduleKey}`;
}

export function buildOverrideEntitlementPayload(
  input: Omit<OverrideOrganizationEntitlementInput, 'organizationId'>
): OverrideEntitlementBody {
  return {
    productKey: input.productKey.trim(),
    moduleKey: input.moduleKey.trim(),
    isEnabled: input.isEnabled,
    reason: input.reason.trim(),
  };
}

export function buildResetEntitlementPayload(
  input: Omit<ResetOrganizationEntitlementInput, 'organizationId'>
): ResetEntitlementBody {
  return {
    productKey: input.productKey.trim(),
    moduleKey: input.moduleKey.trim(),
    reason: input.reason.trim(),
  };
}

export function sortEntitlementsInCatalogOrder(
  entitlements: AdminOrgEntitlementDto[]
): AdminOrgEntitlementDto[] {
  const catalogIndex = new Map<string, number>(
    CANONICAL_ENTITLEMENT_CATALOG.map((pair, idx) => [toEntitlementPairKey(pair), idx])
  );

  return [...entitlements].sort((a, b) => {
    const idxA = catalogIndex.get(toEntitlementPairKey(a)) ?? Number.MAX_SAFE_INTEGER;
    const idxB = catalogIndex.get(toEntitlementPairKey(b)) ?? Number.MAX_SAFE_INTEGER;
    if (idxA !== idxB) {
      return idxA - idxB;
    }
    return a.id.localeCompare(b.id);
  });
}

/**
 * Derives per-row action availability strictly from verified subscription integrity
 * and persisted entitlement state, matching backend guards in PlatformEntitlementAdminService.
 */
export function getEntitlementRowActionAvailability(
  entitlement: Pick<AdminOrgEntitlementDto, 'source' | 'isEnabled'>,
  integrityStatus?: SubscriptionIntegrityStatus
): EntitlementRowActionAvailability {
  if (integrityStatus !== 'VALID') {
    return {
      isIntegrityValid: false,
      canSetEnabled: false,
      canSetDisabled: false,
      canReset: false,
    };
  }

  const isManualOverride = entitlement.source === 'MANUAL_OVERRIDE';

  return {
    isIntegrityValid: true,
    // Backend rejects redundant same-state overrides only when source is already MANUAL_OVERRIDE
    canSetEnabled: !(isManualOverride && entitlement.isEnabled === true),
    canSetDisabled: !(isManualOverride && entitlement.isEnabled === false),
    // Backend reset supports only MANUAL_OVERRIDE and ADDON rows
    canReset: entitlement.source === 'MANUAL_OVERRIDE' || entitlement.source === 'ADDON',
  };
}

/**
 * Returns an advisory warning banner message when the backend-reported organization status
 * or subscription effectiveStatus indicates workspace access is blocked independently of module entitlements.
 */
export function getEntitlementInactiveAccessWarning(
  organizationStatus?: PlatformOrganizationStatus,
  effectiveSubscriptionStatus?: EffectiveSubscriptionStatus | null
): string | null {
  if (organizationStatus && organizationStatus !== 'ACTIVE') {
    return `Organization operational status is ${organizationStatus}. Modifying entitlements updates stored flags only and will not restore tenant workspace access until the organization is activated.`;
  }

  if (
    effectiveSubscriptionStatus === 'SUSPENDED' ||
    effectiveSubscriptionStatus === 'CANCELLED' ||
    effectiveSubscriptionStatus === 'EXPIRED'
  ) {
    return `Current subscription effective status is ${effectiveSubscriptionStatus}. Modifying entitlements will not restore tenant workspace access until an active subscription is restored or renewed.`;
  }

  return null;
}

export function getEntitlementInvalidationKeys(
  organizationId: string
): readonly (readonly unknown[])[] {
  return [
    platformAdminKeys.organizationDetail(organizationId),
    platformAdminKeys.auditLogsRoot(),
  ];
}

export function formatEntitlementBaselineLabel(planDefaultEnabled: boolean | null): string {
  if (planDefaultEnabled === true) {
    return 'Baseline: Enabled';
  }
  if (planDefaultEnabled === false) {
    return 'Baseline: Disabled';
  }
  return 'Unavailable';
}

export function formatEntitlementMutationOutcome(
  action: 'override' | 'reset',
  result: AdminEntitlementMutationResultDto
): EntitlementMutationOutcome {
  const pairLabel = `${result.entitlement.productKey}:${result.entitlement.moduleKey}`;
  const stateLabel = result.entitlement.isEnabled ? 'Enabled' : 'Disabled';

  const successMessage =
    action === 'override'
      ? `Manual override saved for ${pairLabel}: ${stateLabel} (source: ${result.entitlement.source}).`
      : `Entitlement ${pairLabel} reverted to ${result.entitlement.source} baseline (${stateLabel}; override reason cleared).`;

  const accessWarning = result.subscription.blocksWorkspaceAccess
    ? result.accessNotice ||
      `Workspace access remains blocked (${result.organization.status} org / ${result.subscription.effectiveStatus} subscription) until active status is restored.`
    : result.accessNotice || null;

  return {
    successMessage,
    accessWarning,
  };
}
