import { validateReasonInput } from '../../../utils/reasonValidation';
import type {
  AdminPlanDto,
  CreateAdminPlanInput,
  PlanEntitlementPair,
  PlanLimitsMap,
  PlanLimitValue,
  SupportedCurrency,
  UpdateAdminPlanBody,
} from '../types/platformAdmin.types';
import { platformAdminKeys } from './platformAdminKeys';

export const MAX_PLAN_PRICE_CENTS = 2_147_483_647;
export const MAX_PLAN_TRIAL_DAYS = 365;
export const MAX_PLAN_LIMITS_ENTRIES = 50;
export const MAX_PLAN_LIMIT_KEY_LENGTH = 64;
export const MAX_PLAN_LIMIT_STRING_LENGTH = 120;
export const MAX_PLAN_DESCRIPTION_LENGTH = 1000;
export const MAX_PLAN_NAME_LENGTH = 120;
export const MIN_PLAN_NAME_LENGTH = 2;

export const SUPPORTED_DB_CURRENCIES: readonly SupportedCurrency[] = [
  'USD',
  'INR',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'AUD',
  'CAD',
] as const;

export const CANONICAL_ENTITLEMENT_CATALOG: readonly PlanEntitlementPair[] = [
  { productKey: 'ERP', moduleKey: 'sales' },
  { productKey: 'ERP', moduleKey: 'crm' },
  { productKey: 'ERP', moduleKey: 'purchase' },
  { productKey: 'ERP', moduleKey: 'inventory' },
  { productKey: 'ERP', moduleKey: 'hr' },
  { productKey: 'E-COMMERCE', moduleKey: 'ecommerce' },
  { productKey: 'WEBSITE', moduleKey: 'website' },
] as const;

export const SYSTEM_PLAN_CODE_SET = new Set(['FREE_TRIAL', 'LEGACY_ACTIVE']);

const PLAN_CODE_REGEX = /^[A-Z][A-Z0-9_]{1,49}$/;
const CURRENCY_SET = new Set<string>(SUPPORTED_DB_CURRENCIES);

export interface PlanFormDraftInput {
  code?: string;
  name: string;
  description: string;
  currency: string;
  priceMonthlyCents: string | number;
  priceYearlyCents: string | number;
  trialDays: string | number;
  defaultEntitlements: PlanEntitlementPair[];
  limitsJson: string;
  isPublic: boolean;
  reason: string;
}

export type BuildPlanPayloadResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

export interface PlanEditability {
  isSystemPlan: boolean;
  isCurrencyLocked: boolean;
  currencyLockReason: string | null;
  isMonthlyPriceLocked: boolean;
  isYearlyPriceLocked: boolean;
  isTrialDaysLocked: boolean;
  isEntitlementsLocked: boolean;
  isPublicLocked: boolean;
  publicLockReason: string | null;
  canActivate: boolean;
  canDeactivate: boolean;
  deactivateDisabledReason: string | null;
}

export type PlatformPlanMutationName =
  | 'createPlan'
  | 'updatePlan'
  | 'activatePlan'
  | 'deactivatePlan';

export function isSystemPlanCode(code: string | undefined | null): boolean {
  return Boolean(code && SYSTEM_PLAN_CODE_SET.has(code));
}

export function getEntitlementKey(pair: PlanEntitlementPair): string {
  return `${pair.productKey}:${pair.moduleKey}`;
}

export function isCanonicalEntitlementPair(pair: PlanEntitlementPair): boolean {
  return CANONICAL_ENTITLEMENT_CATALOG.some(
    (item) => item.productKey === pair.productKey && item.moduleKey === pair.moduleKey
  );
}

export function normalizeEntitlementPairs(pairs: PlanEntitlementPair[]): PlanEntitlementPair[] {
  const seen = new Set<string>();
  const normalized: PlanEntitlementPair[] = [];

  for (const pair of pairs) {
    const key = getEntitlementKey(pair);
    if (!seen.has(key) && isCanonicalEntitlementPair(pair)) {
      seen.add(key);
      normalized.push({ productKey: pair.productKey, moduleKey: pair.moduleKey });
    }
  }

  return normalized;
}

export function areEntitlementArraysEqual(
  a: PlanEntitlementPair[] | undefined | null,
  b: PlanEntitlementPair[] | undefined | null
): boolean {
  const keysA = (a || []).map(getEntitlementKey).sort();
  const keysB = (b || []).map(getEntitlementKey).sort();
  if (keysA.length !== keysB.length) {
    return false;
  }
  return keysA.every((key, idx) => key === keysB[idx]);
}

export function validateEntitlementPairs(
  pairs: PlanEntitlementPair[]
): { ok: true; value: PlanEntitlementPair[] } | { ok: false; error: string } {
  if (!Array.isArray(pairs) || pairs.length === 0) {
    return { ok: false, error: 'Select at least one canonical entitlement module.' };
  }

  const seen = new Set<string>();
  const validated: PlanEntitlementPair[] = [];

  for (const pair of pairs) {
    if (!pair || !isCanonicalEntitlementPair(pair)) {
      return {
        ok: false,
        error: `Unsupported entitlement pair "${pair?.productKey || ''}:${pair?.moduleKey || ''}".`,
      };
    }

    const key = getEntitlementKey(pair);
    if (seen.has(key)) {
      return { ok: false, error: `Duplicate entitlement pair "${key}" is not allowed.` };
    }
    seen.add(key);
    validated.push({ productKey: pair.productKey, moduleKey: pair.moduleKey });
  }

  return { ok: true, value: validated };
}

export function validatePlanCode(
  rawCode: string
): { ok: true; value: string } | { ok: false; error: string } {
  const normalized = (rawCode || '').trim().toUpperCase();
  if (!normalized) {
    return { ok: false, error: 'Plan code is required.' };
  }
  if (!PLAN_CODE_REGEX.test(normalized)) {
    return {
      ok: false,
      error:
        'Plan code must start with a letter and use 2–50 uppercase letters, digits, or underscores.',
    };
  }
  return { ok: true, value: normalized };
}

export function validatePlanName(
  rawName: string
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = (rawName || '').trim();
  if (trimmed.length < MIN_PLAN_NAME_LENGTH) {
    return {
      ok: false,
      error: `Plan name must be at least ${MIN_PLAN_NAME_LENGTH} characters.`,
    };
  }
  if (trimmed.length > MAX_PLAN_NAME_LENGTH) {
    return {
      ok: false,
      error: `Plan name cannot exceed ${MAX_PLAN_NAME_LENGTH} characters.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function normalizePlanDescription(
  rawDescription: string | null | undefined
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (rawDescription === null || rawDescription === undefined) {
    return { ok: true, value: null };
  }
  const trimmed = rawDescription.trim();
  if (trimmed.length > MAX_PLAN_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      error: `Description cannot exceed ${MAX_PLAN_DESCRIPTION_LENGTH} characters.`,
    };
  }
  return { ok: true, value: trimmed === '' ? null : trimmed };
}

export function validateCurrencyCode(
  rawCurrency: string
): { ok: true; value: SupportedCurrency } | { ok: false; error: string } {
  const normalized = (rawCurrency || '').trim().toUpperCase();
  if (!CURRENCY_SET.has(normalized)) {
    return {
      ok: false,
      error: `Currency must be one of ${SUPPORTED_DB_CURRENCIES.join(', ')}.`,
    };
  }
  return { ok: true, value: normalized as SupportedCurrency };
}

export function parseNonNegativeIntegerCents(
  rawValue: string | number,
  fieldLabel: string
): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue) || !Number.isInteger(rawValue)) {
      return { ok: false, error: `${fieldLabel} must be a whole integer in cents.` };
    }
    if (rawValue < 0 || rawValue > MAX_PLAN_PRICE_CENTS) {
      return {
        ok: false,
        error: `${fieldLabel} must be between 0 and ${MAX_PLAN_PRICE_CENTS} cents.`,
      };
    }
    return { ok: true, value: rawValue };
  }

  const trimmed = rawValue.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return { ok: false, error: `${fieldLabel} must be a non-negative whole integer in cents.` };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_PLAN_PRICE_CENTS) {
    return {
      ok: false,
      error: `${fieldLabel} must be between 0 and ${MAX_PLAN_PRICE_CENTS} cents.`,
    };
  }

  return { ok: true, value: parsed };
}

export function parseTrialDaysInput(
  rawValue: string | number
): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue) || !Number.isInteger(rawValue)) {
      return { ok: false, error: 'Trial days must be a whole integer.' };
    }
    if (rawValue < 0 || rawValue > MAX_PLAN_TRIAL_DAYS) {
      return {
        ok: false,
        error: `Trial days must be between 0 and ${MAX_PLAN_TRIAL_DAYS}.`,
      };
    }
    return { ok: true, value: rawValue };
  }

  const trimmed = rawValue.trim();
  if (trimmed === '') {
    return { ok: true, value: 0 };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: 'Trial days must be a non-negative whole integer.' };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_PLAN_TRIAL_DAYS) {
    return {
      ok: false,
      error: `Trial days must be between 0 and ${MAX_PLAN_TRIAL_DAYS}.`,
    };
  }

  return { ok: true, value: parsed };
}

export function formatPlanLimitsJson(limits?: Record<string, unknown> | null): string {
  if (!limits || Object.keys(limits).length === 0) {
    return '{}';
  }
  return JSON.stringify(limits, null, 2);
}

export function parsePlanLimitsJson(
  rawJson: string
): { ok: true; value: PlanLimitsMap } | { ok: false; error: string } {
  const trimmed = (rawJson || '').trim();
  if (!trimmed) {
    return { ok: true, value: {} };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Limits must be valid JSON (e.g. {"maxUsers": 25}).' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'Limits JSON must be a plain key/value object.' };
  }

  const entries = Object.entries(parsed as Record<string, unknown>);
  if (entries.length > MAX_PLAN_LIMITS_ENTRIES) {
    return {
      ok: false,
      error: `Limits cannot exceed ${MAX_PLAN_LIMITS_ENTRIES} entries.`,
    };
  }

  const normalized: PlanLimitsMap = {};
  for (const [rawKey, value] of entries) {
    const key = rawKey.trim();
    if (!key || key.length > MAX_PLAN_LIMIT_KEY_LENGTH) {
      return {
        ok: false,
        error: `Limit key "${rawKey}" must be 1–${MAX_PLAN_LIMIT_KEY_LENGTH} non-blank characters.`,
      };
    }

    if (value === null || typeof value === 'boolean') {
      normalized[key] = value;
      continue;
    }

    if (typeof value === 'number') {
      if (!Number.isFinite(value) || value < 0) {
        return {
          ok: false,
          error: `Limit "${key}" numeric value must be finite and non-negative.`,
        };
      }
      normalized[key] = value;
      continue;
    }

    if (typeof value === 'string') {
      if (value.length > MAX_PLAN_LIMIT_STRING_LENGTH) {
        return {
          ok: false,
          error: `Limit "${key}" string value cannot exceed ${MAX_PLAN_LIMIT_STRING_LENGTH} characters.`,
        };
      }
      normalized[key] = value;
      continue;
    }

    return {
      ok: false,
      error: `Limit "${key}" must be a non-negative number, boolean, short string, or null.`,
    };
  }

  return { ok: true, value: normalized };
}

export function arePlanLimitsEqual(
  a: Record<string, unknown> | undefined | null,
  b: Record<string, unknown> | undefined | null
): boolean {
  const normA = Object.entries(a || {}).sort(([k1], [k2]) => k1.localeCompare(k2));
  const normB = Object.entries(b || {}).sort(([k1], [k2]) => k1.localeCompare(k2));

  if (normA.length !== normB.length) {
    return false;
  }

  return normA.every(([key, value], idx) => {
    const [otherKey, otherValue] = normB[idx];
    return key === otherKey && Object.is(value as PlanLimitValue, otherValue as PlanLimitValue);
  });
}

export function getPlanEditability(plan: AdminPlanDto): PlanEditability {
  const systemPlan = plan.isSystemPlan || isSystemPlanCode(plan.code);
  const activeCount = Number(plan.activeSubscriberCount || 0);

  let currencyLockReason: string | null = null;
  if (systemPlan) {
    currencyLockReason = `Currency is locked for system plan "${plan.code}".`;
  } else if (activeCount > 0) {
    currencyLockReason = `Currency cannot be changed while ${activeCount} current active or trialing subscriber${activeCount === 1 ? ' uses' : 's use'} this plan.`;
  }

  const publicLockReason =
    plan.code === 'LEGACY_ACTIVE'
      ? 'System plan "LEGACY_ACTIVE" must remain private (isPublic=false).'
      : null;

  const deactivateDisabledReason = systemPlan
    ? `System plan "${plan.code}" cannot be deactivated.`
    : null;

  return {
    isSystemPlan: systemPlan,
    isCurrencyLocked: systemPlan || activeCount > 0,
    currencyLockReason,
    isMonthlyPriceLocked: systemPlan,
    isYearlyPriceLocked: systemPlan,
    isTrialDaysLocked: systemPlan,
    isEntitlementsLocked: systemPlan,
    isPublicLocked: plan.code === 'LEGACY_ACTIVE',
    publicLockReason,
    canActivate: !plan.isActive,
    canDeactivate: !systemPlan && plan.isActive,
    deactivateDisabledReason,
  };
}

export function buildCreatePlanPayload(
  input: PlanFormDraftInput
): BuildPlanPayloadResult<CreateAdminPlanInput> {
  const fieldErrors: Record<string, string> = {};

  const codeResult = validatePlanCode(input.code || '');
  if (!codeResult.ok) fieldErrors.code = codeResult.error;

  const nameResult = validatePlanName(input.name);
  if (!nameResult.ok) fieldErrors.name = nameResult.error;

  const descResult = normalizePlanDescription(input.description);
  if (!descResult.ok) fieldErrors.description = descResult.error;

  const currencyResult = validateCurrencyCode(input.currency);
  if (!currencyResult.ok) fieldErrors.currency = currencyResult.error;

  const monthlyResult = parseNonNegativeIntegerCents(
    input.priceMonthlyCents,
    'Monthly price'
  );
  if (!monthlyResult.ok) fieldErrors.priceMonthlyCents = monthlyResult.error;

  const yearlyResult = parseNonNegativeIntegerCents(input.priceYearlyCents, 'Yearly price');
  if (!yearlyResult.ok) fieldErrors.priceYearlyCents = yearlyResult.error;

  const trialDaysResult = parseTrialDaysInput(input.trialDays);
  if (!trialDaysResult.ok) fieldErrors.trialDays = trialDaysResult.error;

  const entitlementsResult = validateEntitlementPairs(input.defaultEntitlements);
  if (!entitlementsResult.ok) fieldErrors.defaultEntitlements = entitlementsResult.error;

  const limitsResult = parsePlanLimitsJson(input.limitsJson);
  if (!limitsResult.ok) fieldErrors.limits = limitsResult.error;

  const reasonResult = validateReasonInput(input.reason);
  if (!reasonResult.valid) {
    fieldErrors.reason = reasonResult.error || 'Reason is required.';
  }

  const errorKeys = Object.keys(fieldErrors);
  if (errorKeys.length > 0) {
    return {
      ok: false,
      message: fieldErrors[errorKeys[0]],
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      code: (codeResult as { ok: true; value: string }).value,
      name: (nameResult as { ok: true; value: string }).value,
      description: (descResult as { ok: true; value: string | null }).value,
      currency: (currencyResult as { ok: true; value: SupportedCurrency }).value,
      priceMonthlyCents: (monthlyResult as { ok: true; value: number }).value,
      priceYearlyCents: (yearlyResult as { ok: true; value: number }).value,
      trialDays: (trialDaysResult as { ok: true; value: number }).value,
      defaultEntitlements: (entitlementsResult as { ok: true; value: PlanEntitlementPair[] }).value,
      limits: (limitsResult as { ok: true; value: PlanLimitsMap }).value,
      isPublic: Boolean(input.isPublic),
      reason: reasonResult.trimmed,
    },
  };
}

export function buildUpdatePlanPayload(
  original: AdminPlanDto,
  input: PlanFormDraftInput
): BuildPlanPayloadResult<UpdateAdminPlanBody> {
  const fieldErrors: Record<string, string> = {};
  const editability = getPlanEditability(original);

  const nameResult = validatePlanName(input.name);
  if (!nameResult.ok) fieldErrors.name = nameResult.error;

  const descResult = normalizePlanDescription(input.description);
  if (!descResult.ok) fieldErrors.description = descResult.error;

  const limitsResult = parsePlanLimitsJson(input.limitsJson);
  if (!limitsResult.ok) fieldErrors.limits = limitsResult.error;

  const reasonResult = validateReasonInput(input.reason);
  if (!reasonResult.valid) {
    fieldErrors.reason = reasonResult.error || 'Reason is required.';
  }

  const currencyResult = editability.isCurrencyLocked
    ? ({ ok: true, value: original.currency as SupportedCurrency } as const)
    : validateCurrencyCode(input.currency);
  if (!currencyResult.ok) fieldErrors.currency = currencyResult.error;

  const monthlyResult = editability.isMonthlyPriceLocked
    ? ({ ok: true, value: original.priceMonthlyCents } as const)
    : parseNonNegativeIntegerCents(input.priceMonthlyCents, 'Monthly price');
  if (!monthlyResult.ok) fieldErrors.priceMonthlyCents = monthlyResult.error;

  const yearlyResult = editability.isYearlyPriceLocked
    ? ({ ok: true, value: original.priceYearlyCents } as const)
    : parseNonNegativeIntegerCents(input.priceYearlyCents, 'Yearly price');
  if (!yearlyResult.ok) fieldErrors.priceYearlyCents = yearlyResult.error;

  const trialDaysResult = editability.isTrialDaysLocked
    ? ({ ok: true, value: original.trialDays } as const)
    : parseTrialDaysInput(input.trialDays);
  if (!trialDaysResult.ok) fieldErrors.trialDays = trialDaysResult.error;

  const entitlementsResult = editability.isEntitlementsLocked
    ? ({ ok: true, value: original.defaultEntitlements } as const)
    : validateEntitlementPairs(input.defaultEntitlements);
  if (!entitlementsResult.ok) fieldErrors.defaultEntitlements = entitlementsResult.error;

  if (editability.isPublicLocked && Boolean(input.isPublic)) {
    fieldErrors.isPublic =
      editability.publicLockReason || 'LEGACY_ACTIVE must remain private.';
  }

  const errorKeys = Object.keys(fieldErrors);
  if (errorKeys.length > 0) {
    return {
      ok: false,
      message: fieldErrors[errorKeys[0]],
      fieldErrors,
    };
  }

  // Diff-only payload: omit unchanged fields and never emit immutable fields
  // (code, isDefaultTrial, isActive) or locked system/currency properties.
  const diff: UpdateAdminPlanBody = {
    reason: reasonResult.trimmed,
  };

  let changedCount = 0;
  const nextName = (nameResult as { ok: true; value: string }).value;
  if (nextName !== original.name) {
    diff.name = nextName;
    changedCount += 1;
  }

  const nextDescription = (descResult as { ok: true; value: string | null }).value;
  if (nextDescription !== (original.description ?? null)) {
    diff.description = nextDescription;
    changedCount += 1;
  }

  if (!editability.isCurrencyLocked) {
    const nextCurrency = (currencyResult as { ok: true; value: SupportedCurrency }).value;
    if (nextCurrency !== original.currency) {
      diff.currency = nextCurrency;
      changedCount += 1;
    }
  }

  if (!editability.isMonthlyPriceLocked) {
    const nextMonthly = (monthlyResult as { ok: true; value: number }).value;
    if (nextMonthly !== original.priceMonthlyCents) {
      diff.priceMonthlyCents = nextMonthly;
      changedCount += 1;
    }
  }

  if (!editability.isYearlyPriceLocked) {
    const nextYearly = (yearlyResult as { ok: true; value: number }).value;
    if (nextYearly !== original.priceYearlyCents) {
      diff.priceYearlyCents = nextYearly;
      changedCount += 1;
    }
  }

  if (!editability.isTrialDaysLocked) {
    const nextTrialDays = (trialDaysResult as { ok: true; value: number }).value;
    if (nextTrialDays !== original.trialDays) {
      diff.trialDays = nextTrialDays;
      changedCount += 1;
    }
  }

  if (!editability.isEntitlementsLocked) {
    const nextEntitlements = (
      entitlementsResult as { ok: true; value: PlanEntitlementPair[] }
    ).value;
    if (!areEntitlementArraysEqual(nextEntitlements, original.defaultEntitlements)) {
      diff.defaultEntitlements = nextEntitlements;
      changedCount += 1;
    }
  }

  const nextLimits = (limitsResult as { ok: true; value: PlanLimitsMap }).value;
  if (!arePlanLimitsEqual(nextLimits, original.limits)) {
    diff.limits = nextLimits;
    changedCount += 1;
  }

  if (!editability.isPublicLocked) {
    const nextPublic = Boolean(input.isPublic);
    if (nextPublic !== original.isPublic) {
      diff.isPublic = nextPublic;
      changedCount += 1;
    }
  }

  if (changedCount === 0) {
    return {
      ok: false,
      message: 'Make at least one permitted field change before saving.',
      fieldErrors: {},
    };
  }

  return { ok: true, data: diff };
}

export function getPlanMutationInvalidationKeys(
  mutation: PlatformPlanMutationName,
  planId?: string
): Array<readonly unknown[]> {
  switch (mutation) {
    case 'createPlan':
      return [platformAdminKeys.plansRoot(), platformAdminKeys.auditLogsRoot()];
    case 'updatePlan':
    case 'activatePlan':
    case 'deactivatePlan':
      return [
        platformAdminKeys.plansRoot(),
        ...(planId ? [platformAdminKeys.planDetail(planId)] : []),
        platformAdminKeys.auditLogsRoot(),
      ];
  }
}
