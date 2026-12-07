import { config } from './index';
import {
  supportedCurrencyAllowlist,
  SupportedCurrency,
  EntitlementPair,
  isValidProductModulePair,
  ProductKey,
  ModuleKey,
} from '../database/schema/subscription/subscriptionPlans';

export interface SubscriptionConfigInput {
  SUBSCRIPTION_TRIAL_DAYS?: string;
  SUBSCRIPTION_CURRENCY?: string;
  SUBSCRIPTION_SUPPORTED_CURRENCIES?: string;
  SUBSCRIPTION_TRIAL_MODULES?: string;
  SUBSCRIPTION_ENFORCEMENT_ENABLED?: string;
}

export interface ValidatedSubscriptionConfig {
  enforcementEnabled: boolean;
  trialDays: number;
  currency: SupportedCurrency;
  supportedCurrencies: SupportedCurrency[];
  trialEntitlements: EntitlementPair[];
}

const DB_ALLOWED_CURRENCY_SET = new Set<string>(supportedCurrencyAllowlist);

/** Minimum allowed subscription trial duration in whole days (inclusive). */
export const MIN_SUBSCRIPTION_TRIAL_DAYS = 1;

/**
 * Maximum allowed subscription trial duration in whole days (inclusive, 1 year).
 * Enforced to prevent accidental unbounded or multi-year trial provisioning from misconfigured env vars.
 */
export const MAX_SUBSCRIPTION_TRIAL_DAYS = 365;

/**
 * Validates supported currency allowlist and primary billing currency without silent fallbacks.
 */
export function validateCurrencyConfig(
  source: SubscriptionConfigInput = process.env
): { currency: SupportedCurrency; supportedCurrencies: SupportedCurrency[] } {
  const rawSupported = (source.SUBSCRIPTION_SUPPORTED_CURRENCIES ?? '').trim();
  if (!rawSupported) {
    throw new Error(
      'SUBSCRIPTION_SUPPORTED_CURRENCIES is required and cannot be empty (no silent currency allowlist fallback).'
    );
  }

  const parsedAllowlist = Array.from(
    new Set(
      rawSupported
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean)
    )
  );

  if (parsedAllowlist.length === 0) {
    throw new Error('SUBSCRIPTION_SUPPORTED_CURRENCIES must contain at least one valid ISO currency code.');
  }

  for (const code of parsedAllowlist) {
    if (!DB_ALLOWED_CURRENCY_SET.has(code)) {
      throw new Error(
        `Unsupported currency "${code}" in SUBSCRIPTION_SUPPORTED_CURRENCIES. Allowed ISO 4217 codes: ${supportedCurrencyAllowlist.join(', ')}.`
      );
    }
  }

  const rawCurrency = (source.SUBSCRIPTION_CURRENCY ?? '').trim().toUpperCase();
  if (!rawCurrency) {
    throw new Error(
      'SUBSCRIPTION_CURRENCY is required (no silent fallback to USD).'
    );
  }

  if (!DB_ALLOWED_CURRENCY_SET.has(rawCurrency)) {
    throw new Error(
      `Invalid SUBSCRIPTION_CURRENCY "${rawCurrency}". Allowed ISO 4217 codes: ${supportedCurrencyAllowlist.join(', ')}.`
    );
  }

  if (!parsedAllowlist.includes(rawCurrency)) {
    throw new Error(
      `SUBSCRIPTION_CURRENCY "${rawCurrency}" must be included in SUBSCRIPTION_SUPPORTED_CURRENCIES (${parsedAllowlist.join(', ')}).`
    );
  }

  return {
    currency: rawCurrency as SupportedCurrency,
    supportedCurrencies: parsedAllowlist as SupportedCurrency[],
  };
}

/**
 * Validates explicit trial duration and trial entitlement catalog without silent fallbacks.
 */
export function validateTrialConfig(
  source: SubscriptionConfigInput = process.env
): { trialDays: number; trialEntitlements: EntitlementPair[] } {
  const rawDays = (source.SUBSCRIPTION_TRIAL_DAYS ?? '').trim();
  if (!rawDays) {
    throw new Error(
      'SUBSCRIPTION_TRIAL_DAYS is required (no silent default trial duration fallback).'
    );
  }

  if (!/^\d+$/.test(rawDays)) {
    throw new Error(
      `Invalid SUBSCRIPTION_TRIAL_DAYS "${rawDays}". Expected a positive whole integer.`
    );
  }

  const trialDays = Number.parseInt(rawDays, 10);
  if (trialDays < MIN_SUBSCRIPTION_TRIAL_DAYS || trialDays > MAX_SUBSCRIPTION_TRIAL_DAYS) {
    throw new Error(
      `SUBSCRIPTION_TRIAL_DAYS must be between ${MIN_SUBSCRIPTION_TRIAL_DAYS} and ${MAX_SUBSCRIPTION_TRIAL_DAYS} (received ${trialDays}).`
    );
  }

  const rawModules = (source.SUBSCRIPTION_TRIAL_MODULES ?? '').trim();
  if (!rawModules) {
    throw new Error(
      'SUBSCRIPTION_TRIAL_MODULES is required (comma-separated PRODUCT:module pairs, e.g. ERP:sales,ERP:crm).'
    );
  }

  const seen = new Set<string>();
  const trialEntitlements: EntitlementPair[] = [];

  for (const token of rawModules.split(',').map((s) => s.trim()).filter(Boolean)) {
    const parts = token.split(':');
    if (parts.length !== 2) {
      throw new Error(
        `Invalid SUBSCRIPTION_TRIAL_MODULES entry "${token}". Expected PRODUCT:module format.`
      );
    }

    const productKey = parts[0].trim().toUpperCase();
    const moduleKey = parts[1].trim().toLowerCase();

    if (!isValidProductModulePair(productKey, moduleKey)) {
      throw new Error(
        `Invalid product/module pair "${productKey}:${moduleKey}" in SUBSCRIPTION_TRIAL_MODULES.`
      );
    }

    const dedupeKey = `${productKey}:${moduleKey}`;
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      trialEntitlements.push({
        productKey: productKey as ProductKey,
        moduleKey: moduleKey as ModuleKey,
      });
    }
  }

  if (trialEntitlements.length === 0) {
    throw new Error('SUBSCRIPTION_TRIAL_MODULES must specify at least one valid product:module pair.');
  }

  return { trialDays, trialEntitlements };
}

/**
 * Validates full Phase 1C subscription configuration strictly (fail-closed).
 */
export function validateSubscriptionConfig(
  source: SubscriptionConfigInput = process.env
): ValidatedSubscriptionConfig {
  const { currency, supportedCurrencies } = validateCurrencyConfig(source);
  const { trialDays, trialEntitlements } = validateTrialConfig(source);
  const enforcementEnabled = (source.SUBSCRIPTION_ENFORCEMENT_ENABLED ?? 'false').trim() === 'true';

  return {
    enforcementEnabled,
    trialDays,
    currency,
    supportedCurrencies,
    trialEntitlements,
  };
}

export interface EnforcementResolutionOptions {
  /** Explicit injected resolver for isolated deterministic tests. */
  isEnforcementEnabled?: () => boolean;
  /** Optional override for startup config flag when unit-testing production behavior. */
  startupEnforcementEnabled?: boolean;
  /** Optional override for production mode when unit-testing production behavior. */
  isProduction?: boolean;
}

/**
 * Single runtime source of truth for subscription enforcement status across middleware and
 * read-only summary services.
 * - Production (`isProduction === true`) strictly trusts validated startup config and ignores
 *   in-process `process.env` mutations so enforcement cannot be toggled silently at request time.
 * - Non-production (`development` / `test`) preserves dynamic test-suite toggles while keeping
 *   middleware and summary responses consistent.
 */
export function resolveSubscriptionEnforcementEnabled(
  options?: EnforcementResolutionOptions
): boolean {
  if (options?.isEnforcementEnabled) {
    return options.isEnforcementEnabled();
  }

  const startupEnabled =
    options?.startupEnforcementEnabled ?? config.subscription.enforcementEnabled;
  const isProd = options?.isProduction ?? config.app.isProduction;

  if (isProd) {
    return startupEnabled;
  }

  return startupEnabled || (process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED ?? '').trim() === 'true';
}
