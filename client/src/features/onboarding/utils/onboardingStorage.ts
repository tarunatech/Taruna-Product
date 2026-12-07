import type {
  BusinessInfo,
  OnboardingModuleId,
  OnboardingWorkspaceState,
} from '../types/onboarding.types';

export const LEGACY_ONBOARDING_STORAGE_KEY = 'taruna_onboarding_workspace';
export const LEGACY_MODULE_SELECTION_STORAGE_KEY = 'taruna_selected_modules';
export const ONBOARDING_GUEST_STORAGE_KEY = 'taruna_onboarding_workspace:guest';
export const ONBOARDING_USER_STORAGE_PREFIX = 'taruna_onboarding_workspace:user:';

const VALID_ONBOARDING_MODULE_IDS = new Set<OnboardingModuleId>([
  'website',
  'ecommerce',
  'platform-orgs',
  'platform-members',
  'platform-roles',
  'platform-settings',
  'crm',
  'sales',
  'purchase',
  'inventory',
  'hr',
]);

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length?: number;
  key?(index: number): string | null;
}

const DEFAULT_STATE: OnboardingWorkspaceState = {
  selectedModules: ['crm', 'sales', 'purchase', 'inventory', 'hr'],
  businessInfo: null,
  initializedAt: null,
  createdOrganizationId: null,
  ownerUserId: null,
};

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function getOnboardingStorageKey(userId?: string | null): string {
  const normalized = typeof userId === 'string' ? userId.trim() : '';
  return normalized ? `${ONBOARDING_USER_STORAGE_PREFIX}${normalized}` : ONBOARDING_GUEST_STORAGE_KEY;
}

export function sanitizeOnboardingModuleIds(rawIds: unknown): OnboardingModuleId[] {
  if (!Array.isArray(rawIds)) return [];
  const seen = new Set<OnboardingModuleId>();
  const sanitized: OnboardingModuleId[] = [];
  for (const item of rawIds) {
    if (typeof item === 'string' && VALID_ONBOARDING_MODULE_IDS.has(item as OnboardingModuleId)) {
      const id = item as OnboardingModuleId;
      if (!seen.has(id)) {
        seen.add(id);
        sanitized.push(id);
      }
    }
  }
  return sanitized;
}

/**
 * Purges legacy unscoped keys so prior-user or pre-upgrade unscoped data can never silently attach
 * to another authenticated account.
 */
export function purgeLegacyUnscopedOnboardingStorage(storage?: StorageLike | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  store.removeItem(LEGACY_ONBOARDING_STORAGE_KEY);
  store.removeItem(LEGACY_MODULE_SELECTION_STORAGE_KEY);
}

export const getOnboardingState = (
  userId?: string | null,
  storage?: StorageLike | null
): OnboardingWorkspaceState => {
  const store = resolveStorage(storage);
  const normalizedUserId = typeof userId === 'string' && userId.trim() ? userId.trim() : null;
  if (!store) {
    return { ...DEFAULT_STATE, ownerUserId: normalizedUserId };
  }

  // Never allow legacy unscoped keys to silently populate an authenticated or new session
  purgeLegacyUnscopedOnboardingStorage(store);

  const key = getOnboardingStorageKey(normalizedUserId);
  try {
    const raw = store.getItem(key);
    if (!raw) {
      return { ...DEFAULT_STATE, ownerUserId: normalizedUserId };
    }

    const parsed = JSON.parse(raw) as Partial<OnboardingWorkspaceState>;
    const parsedOwner = typeof parsed.ownerUserId === 'string' && parsed.ownerUserId.trim()
      ? parsed.ownerUserId.trim()
      : null;

    // Strict owner isolation: reject mismatched owner metadata
    if (normalizedUserId && parsedOwner !== normalizedUserId) {
      store.removeItem(key);
      return { ...DEFAULT_STATE, ownerUserId: normalizedUserId };
    }
    if (!normalizedUserId && parsedOwner !== null) {
      store.removeItem(key);
      return { ...DEFAULT_STATE, ownerUserId: null };
    }

    const sanitizedModules = sanitizeOnboardingModuleIds(parsed.selectedModules);

    return {
      selectedModules: Array.isArray(parsed.selectedModules)
        ? sanitizedModules
        : [...DEFAULT_STATE.selectedModules],
      businessInfo: parsed.businessInfo ?? null,
      initializedAt: parsed.initializedAt ?? null,
      createdOrganizationId: parsed.createdOrganizationId ?? null,
      ownerUserId: normalizedUserId,
    };
  } catch {
    return { ...DEFAULT_STATE, ownerUserId: normalizedUserId };
  }
};

export const saveSelectedModules = (
  selectedModules: OnboardingModuleId[],
  userId?: string | null,
  storage?: StorageLike | null
): OnboardingWorkspaceState => {
  const store = resolveStorage(storage);
  const normalizedUserId = typeof userId === 'string' && userId.trim() ? userId.trim() : null;
  const current = getOnboardingState(normalizedUserId, store);
  const next: OnboardingWorkspaceState = {
    ...current,
    selectedModules: sanitizeOnboardingModuleIds(selectedModules),
    ownerUserId: normalizedUserId,
  };
  if (store) {
    store.setItem(getOnboardingStorageKey(normalizedUserId), JSON.stringify(next));
  }
  return next;
};

export const saveBusinessInfo = (
  businessInfo: BusinessInfo,
  createdOrganizationId?: string | null,
  userId?: string | null,
  storage?: StorageLike | null
): OnboardingWorkspaceState => {
  const store = resolveStorage(storage);
  const normalizedUserId = typeof userId === 'string' && userId.trim() ? userId.trim() : null;
  const current = getOnboardingState(normalizedUserId, store);
  const next: OnboardingWorkspaceState = {
    ...current,
    businessInfo,
    initializedAt: new Date().toISOString(),
    createdOrganizationId: createdOrganizationId ?? current.createdOrganizationId ?? null,
    ownerUserId: normalizedUserId,
  };
  if (store) {
    store.setItem(getOnboardingStorageKey(normalizedUserId), JSON.stringify(next));
  }
  return next;
};

/**
 * Promotes an anonymous visitor's guest onboarding draft into their newly registered/signed-in
 * user-scoped storage key cleanly, clearing the anonymous draft so another user cannot inherit it.
 */
export const promoteGuestOnboardingToUser = (
  userId: string,
  storage?: StorageLike | null
): OnboardingWorkspaceState => {
  const store = resolveStorage(storage);
  const normalizedUserId = userId.trim();
  const guestState = getOnboardingState(null, store);
  const userState = getOnboardingState(normalizedUserId, store);

  const hasGuestProgress =
    Boolean(guestState.businessInfo) ||
    Boolean(store?.getItem(ONBOARDING_GUEST_STORAGE_KEY));

  const next: OnboardingWorkspaceState = hasGuestProgress
    ? {
        ...guestState,
        ownerUserId: normalizedUserId,
      }
    : {
        ...userState,
        ownerUserId: normalizedUserId,
      };

  if (store) {
    store.setItem(getOnboardingStorageKey(normalizedUserId), JSON.stringify(next));
    store.removeItem(ONBOARDING_GUEST_STORAGE_KEY);
    purgeLegacyUnscopedOnboardingStorage(store);
  }
  return next;
};

export const clearOnboardingState = (
  userId?: string | null,
  storage?: StorageLike | null
): void => {
  const store = resolveStorage(storage);
  if (!store) return;

  purgeLegacyUnscopedOnboardingStorage(store);
  store.removeItem(ONBOARDING_GUEST_STORAGE_KEY);

  if (userId) {
    store.removeItem(getOnboardingStorageKey(userId));
    return;
  }

  // Clear all user-scoped onboarding keys when clearing globally (e.g. logout / account switch)
  if (typeof store.length === 'number' && typeof store.key === 'function') {
    const keysToRemove: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const k = store.key(i);
      if (k && k.startsWith(ONBOARDING_USER_STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      store.removeItem(k);
    }
  }
};
