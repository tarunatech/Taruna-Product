import { ROUTES } from '../../../constants/routes';
import type { DiscoverableUserOrganization } from '../../platform/types/platform.types';
import { normalizeClientPlatformRole } from '../hooks/platformRoleAccess';
import type { PlatformRole } from '../types/authTypes';

export type UserOrganizationRoutingScenario =
  | 'NO_ORGANIZATIONS'
  | 'SUSPENDED_OWNER_ONLY'
  | 'SINGLE_ACTIVE_ORG'
  | 'MULTI_ACTIVE_ORG_SELECTED'
  | 'MULTI_ACTIVE_ORG_NEEDS_SELECTION';

export interface ReconciledOrganizationSelection {
  scenario: UserOrganizationRoutingScenario;
  activeOrgs: DiscoverableUserOrganization[];
  suspendedOwnerOrgs: DiscoverableUserOrganization[];
  verifiedActiveOrgId: string | null;
  shouldClearStoredOrgId: boolean;
  autoSelectOrgId: string | null;
  nextPath: string;
}

function isSafeRelativeAppPath(rawPath: string | null | undefined): rawPath is string {
  if (!rawPath || typeof rawPath !== 'string') {
    return false;
  }
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return false;
  }
  // Reject control characters or embedded scheme tricks
  if (/[\u0000-\u001f]/.test(trimmed)) {
    return false;
  }
  return true;
}

function isPlatformAdminPath(pathname: string): boolean {
  const basePath = pathname.split(/[?#]/)[0] || '';
  return basePath === '/app/platform/admin' || basePath.startsWith('/app/platform/admin/');
}

function isAuthEntryPath(pathname: string): boolean {
  const basePath = pathname.split(/[?#]/)[0] || '';
  return basePath === ROUTES.LOGIN || basePath === ROUTES.REGISTER;
}

/**
 * Validates and constrains an intended redirect target by role to prevent open redirects
 * and cross-persona landings.
 */
export function sanitizeIntendedRedirect(
  rawPath: string | null | undefined,
  role: PlatformRole | null | undefined
): string | null {
  if (!isSafeRelativeAppPath(rawPath)) {
    return null;
  }

  const trimmed = rawPath.trim();
  if (isAuthEntryPath(trimmed)) {
    return null;
  }

  const normalizedRole = normalizeClientPlatformRole(role);
  if (normalizedRole === 'PLATFORM_OWNER') {
    return isPlatformAdminPath(trimmed) ? trimmed : null;
  }

  // Normal tenant USER cannot jump to Platform Owner routes
  if (isPlatformAdminPath(trimmed)) {
    return null;
  }

  return trimmed;
}

export function resolvePlatformOwnerPostLoginPath(intendedPath?: string | null): string {
  const safeIntended = sanitizeIntendedRedirect(intendedPath, 'PLATFORM_OWNER');
  return safeIntended ?? ROUTES.PLATFORM_ADMIN;
}

/**
 * Reconciles `storedActiveOrgId` against server-verified `discoverableOrgs`
 * (from `GET /organizations?includeSuspended=true`) and determines the safe workspace landing route.
 * Never selects an unauthorized or suspended organization into `active_org_id`.
 */
export function reconcileUserOrganizationSelection(params: {
  discoverableOrgs: DiscoverableUserOrganization[];
  storedActiveOrgId: string | null | undefined;
  intendedPath?: string | null;
}): ReconciledOrganizationSelection {
  const { discoverableOrgs, storedActiveOrgId, intendedPath } = params;

  const activeOrgs = discoverableOrgs.filter((org) => org.status === 'ACTIVE');
  const suspendedOwnerOrgs = discoverableOrgs.filter((org) => org.status === 'SUSPENDED');

  const trimmedStored = storedActiveOrgId?.trim() || null;
  const hasValidStoredActiveOrg = Boolean(
    trimmedStored && activeOrgs.some((org) => org.id === trimmedStored)
  );
  const verifiedActiveOrgId = hasValidStoredActiveOrg ? trimmedStored : null;
  const shouldClearStoredOrgId = Boolean(trimmedStored && !hasValidStoredActiveOrg);

  const safeIntended = sanitizeIntendedRedirect(intendedPath, 'USER');

  // 1. Zero active organizations & zero recoverable suspended organizations -> First-time Onboarding
  if (activeOrgs.length === 0 && suspendedOwnerOrgs.length === 0) {
    return {
      scenario: 'NO_ORGANIZATIONS',
      activeOrgs,
      suspendedOwnerOrgs,
      verifiedActiveOrgId: null,
      shouldClearStoredOrgId,
      autoSelectOrgId: null,
      nextPath: ROUTES.ONBOARDING,
    };
  }

  // 2. Zero active organizations, >= 1 suspended Owner org -> Owner Recovery (never blocked dashboard)
  if (activeOrgs.length === 0 && suspendedOwnerOrgs.length > 0) {
    return {
      scenario: 'SUSPENDED_OWNER_ONLY',
      activeOrgs,
      suspendedOwnerOrgs,
      verifiedActiveOrgId: null,
      shouldClearStoredOrgId,
      autoSelectOrgId: null,
      nextPath: ROUTES.PLATFORM_SUBSCRIPTION,
    };
  }

  // 3. Exactly 1 active organization -> Restore/select it cleanly and route to workspace
  if (activeOrgs.length === 1) {
    const autoSelectOrgId = verifiedActiveOrgId ? null : activeOrgs[0].id;
    const defaultDest =
      safeIntended && safeIntended !== ROUTES.ONBOARDING ? safeIntended : ROUTES.DASHBOARD;

    return {
      scenario: 'SINGLE_ACTIVE_ORG',
      activeOrgs,
      suspendedOwnerOrgs,
      verifiedActiveOrgId: verifiedActiveOrgId ?? activeOrgs[0].id,
      shouldClearStoredOrgId,
      autoSelectOrgId,
      nextPath: defaultDest,
    };
  }

  // 4. Multiple active organizations with a verified prior selection -> preserve selection
  if (verifiedActiveOrgId) {
    const defaultDest =
      safeIntended && safeIntended !== ROUTES.ONBOARDING ? safeIntended : ROUTES.DASHBOARD;

    return {
      scenario: 'MULTI_ACTIVE_ORG_SELECTED',
      activeOrgs,
      suspendedOwnerOrgs,
      verifiedActiveOrgId,
      shouldClearStoredOrgId: false,
      autoSelectOrgId: null,
      nextPath: defaultDest,
    };
  }

  // 5. Multiple active organizations without a valid stored selection -> present workspace selection
  return {
    scenario: 'MULTI_ACTIVE_ORG_NEEDS_SELECTION',
    activeOrgs,
    suspendedOwnerOrgs,
    verifiedActiveOrgId: null,
    shouldClearStoredOrgId,
    autoSelectOrgId: null,
    nextPath:
      safeIntended === ROUTES.PLATFORM_SUBSCRIPTION
        ? ROUTES.PLATFORM_SUBSCRIPTION
        : ROUTES.PLATFORM_ORGANIZATIONS,
  };
}
