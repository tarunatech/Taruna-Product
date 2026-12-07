import type { PlatformRole } from '../types/authTypes';

export type AuthLoadingStatus = 'loading' | 'authenticated' | 'unauthenticated';

export function normalizeClientPlatformRole(role: unknown): PlatformRole | null {
  if (role === 'PLATFORM_OWNER' || role === 'USER') {
    return role;
  }
  return null;
}

export function evaluatePlatformRoleAccess(params: {
  status: AuthLoadingStatus;
  isAuthenticated: boolean;
  platformRole: unknown;
  allowedRoles: PlatformRole[];
}): 'loading' | 'authorized' | 'denied' {
  if (params.status === 'loading') {
    return 'loading';
  }
  if (!params.isAuthenticated) {
    return 'denied';
  }
  const normalized = normalizeClientPlatformRole(params.platformRole);
  if (!normalized) {
    return 'denied';
  }
  return params.allowedRoles.includes(normalized) ? 'authorized' : 'denied';
}
