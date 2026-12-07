import type {
  BusinessInfo,
  OnboardingModuleId,
  OnboardingWorkspaceState,
} from '../types/onboarding.types';

const STORAGE_KEY = 'taruna_onboarding_workspace';

const DEFAULT_STATE: OnboardingWorkspaceState = {
  selectedModules: ['crm', 'sales', 'purchase', 'hr'],
  businessInfo: null,
  initializedAt: null,
};

export const getOnboardingState = (): OnboardingWorkspaceState => {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<OnboardingWorkspaceState>;
    return {
      selectedModules: Array.isArray(parsed.selectedModules)
        ? parsed.selectedModules
        : DEFAULT_STATE.selectedModules,
      businessInfo: parsed.businessInfo ?? null,
      initializedAt: parsed.initializedAt ?? null,
    };
  } catch {
    return DEFAULT_STATE;
  }
};

export const saveSelectedModules = (selectedModules: OnboardingModuleId[]): OnboardingWorkspaceState => {
  const current = getOnboardingState();
  const next: OnboardingWorkspaceState = { ...current, selectedModules };
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  return next;
};

export const saveBusinessInfo = (businessInfo: BusinessInfo): OnboardingWorkspaceState => {
  const current = getOnboardingState();
  const next: OnboardingWorkspaceState = {
    ...current,
    businessInfo,
    initializedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  return next;
};

export const clearOnboardingState = (): void => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
  }
};
