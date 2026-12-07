import type { PaginationMeta } from '@/types/common';
import type {
  AdminOrganizationSubscriptionsData,
  AdminOrganizationSubscriptionsResult,
  AdminPlanDto,
  AdminSubscriptionDetailDto,
  AdminSubscriptionMutationResultDto,
  AssignPlanInput,
  EffectiveSubscriptionStatus,
  ListAdminPlansQuery,
  RenewSubscriptionInput,
  SubscriptionIntegrityStatus,
} from '../types/platformAdmin.types';
import { platformAdminKeys } from './platformAdminKeys';

export interface RawOrganizationSubscriptionsEnvelope {
  data: AdminOrganizationSubscriptionsData;
  meta?: PaginationMeta | null;
}

export function adaptOrganizationSubscriptionsResponse(
  envelope: RawOrganizationSubscriptionsEnvelope,
  fallbackPage = 1,
  fallbackLimit = 10
): AdminOrganizationSubscriptionsResult {
  const data = envelope.data;
  const fallbackMeta: PaginationMeta = {
    page: fallbackPage,
    limit: fallbackLimit,
    total: data?.history?.length ?? 0,
    totalPages: 1,
  };

  return {
    data,
    meta: envelope.meta || fallbackMeta,
  };
}

export function buildPlansQueryParams(
  query: ListAdminPlansQuery = {}
): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: query.page ?? 1,
    limit: query.limit ?? 50,
  };

  if (query.isActive !== undefined) {
    params.isActive = query.isActive ? 'true' : 'false';
  }
  if (query.isPublic !== undefined) {
    params.isPublic = query.isPublic ? 'true' : 'false';
  }
  const trimmedSearch = query.search?.trim();
  if (trimmedSearch) {
    params.search = trimmedSearch;
  }

  return params;
}

function toIsoTimestampOrUndefined(value?: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }
  return parsed.toISOString();
}

export function buildAssignPlanPayload(input: Omit<AssignPlanInput, 'organizationId'>): {
  planId: string;
  billingCycle: 'MONTHLY' | 'YEARLY' | 'TRIAL';
  startAt?: string;
  periodEnd?: string;
  reason: string;
} {
  const payload: {
    planId: string;
    billingCycle: 'MONTHLY' | 'YEARLY' | 'TRIAL';
    startAt?: string;
    periodEnd?: string;
    reason: string;
  } = {
    planId: input.planId,
    billingCycle: input.billingCycle,
    reason: input.reason.trim(),
  };

  const startAtIso = toIsoTimestampOrUndefined(input.startAt);
  if (startAtIso) {
    payload.startAt = startAtIso;
  }

  // Never send trialDays (use backend configured duration) and never send periodEnd for TRIAL.
  if (input.billingCycle !== 'TRIAL') {
    const periodEndIso = toIsoTimestampOrUndefined(input.periodEnd);
    if (periodEndIso) {
      payload.periodEnd = periodEndIso;
    }
  }

  return payload;
}

export function buildRenewSubscriptionPayload(
  input: Omit<RenewSubscriptionInput, 'organizationId'>
): {
  planId?: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  startAt?: string;
  periodEnd?: string;
  reason: string;
} {
  const payload: {
    planId?: string;
    billingCycle: 'MONTHLY' | 'YEARLY';
    startAt?: string;
    periodEnd?: string;
    reason: string;
  } = {
    billingCycle: input.billingCycle,
    reason: input.reason.trim(),
  };

  const trimmedPlanId = input.planId?.trim();
  if (trimmedPlanId) {
    payload.planId = trimmedPlanId;
  }

  const startAtIso = toIsoTimestampOrUndefined(input.startAt);
  if (startAtIso) {
    payload.startAt = startAtIso;
  }

  const periodEndIso = toIsoTimestampOrUndefined(input.periodEnd);
  if (periodEndIso) {
    payload.periodEnd = periodEndIso;
  }

  return payload;
}

export function buildReasonActionPayload(reason: string): { reason: string } {
  return { reason: reason.trim() };
}

export function getAssignPlanAllowedCycles(
  plan: Pick<AdminPlanDto, 'code' | 'isSystemPlan'> | undefined,
  hasSubscriptionHistory: boolean
): Array<'MONTHLY' | 'YEARLY' | 'TRIAL'> {
  if (!plan) {
    return [];
  }
  if (plan.code === 'FREE_TRIAL') {
    return hasSubscriptionHistory ? [] : ['TRIAL'];
  }
  if (plan.isSystemPlan || plan.code === 'LEGACY_ACTIVE') {
    return [];
  }
  return ['MONTHLY', 'YEARLY'];
}

export function isPlanAssignable(
  plan: Pick<AdminPlanDto, 'code' | 'isActive' | 'isSystemPlan'>,
  hasSubscriptionHistory: boolean
): boolean {
  if (!plan.isActive) {
    return false;
  }
  return getAssignPlanAllowedCycles(plan, hasSubscriptionHistory).length > 0;
}

export function isPlanRenewable(
  plan: Pick<AdminPlanDto, 'code' | 'isActive' | 'isSystemPlan'>
): boolean {
  return plan.isActive && !plan.isSystemPlan && plan.code !== 'FREE_TRIAL' && plan.code !== 'LEGACY_ACTIVE';
}

export interface LifecycleActionVisibility {
  corruptBlocked: boolean;
  canAssignPlan: boolean;
  canRenew: boolean;
  canScheduleCancel: boolean;
  canCancelImmediate: boolean;
  canSuspendSubscription: boolean;
  canRestoreSubscription: boolean;
}

/**
 * UI guidance helper derived strictly from backend-returned integrity, status, and effectiveStatus.
 * Never replaces backend authorization or lifecycle state validation.
 */
export function getLifecycleActionAvailability(
  integrityStatus: SubscriptionIntegrityStatus,
  currentSub: AdminSubscriptionDetailDto | null,
  effectiveStatus: EffectiveSubscriptionStatus
): LifecycleActionVisibility {
  if (integrityStatus === 'CORRUPT') {
    return {
      corruptBlocked: true,
      canAssignPlan: false,
      canRenew: false,
      canScheduleCancel: false,
      canCancelImmediate: false,
      canSuspendSubscription: false,
      canRestoreSubscription: false,
    };
  }

  if (integrityStatus === 'MISSING' || !currentSub) {
    return {
      corruptBlocked: false,
      canAssignPlan: true,
      canRenew: false,
      canScheduleCancel: false,
      canCancelImmediate: false,
      canSuspendSubscription: false,
      canRestoreSubscription: false,
    };
  }

  const isSuspended = currentSub.status === 'SUSPENDED';
  const isSystemPlan =
    currentSub.planCode === 'FREE_TRIAL' || currentSub.planCode === 'LEGACY_ACTIVE';
  const isEffectivelyActiveOrTrial =
    (currentSub.status === 'TRIALING' || currentSub.status === 'ACTIVE') &&
    (effectiveStatus === 'TRIALING' || effectiveStatus === 'ACTIVE');
  const applicableBoundary =
    currentSub.status === 'TRIALING'
      ? currentSub.trialEndsAt
      : currentSub.currentPeriodEnd;

  return {
    corruptBlocked: false,
    canAssignPlan: !isSuspended,
    canRenew: !isSuspended && !isSystemPlan,
    canScheduleCancel:
      isEffectivelyActiveOrTrial && !currentSub.cancelAtPeriodEnd && Boolean(applicableBoundary),
    canCancelImmediate:
      currentSub.status !== 'CANCELLED' &&
      currentSub.status !== 'EXPIRED' &&
      effectiveStatus !== 'CANCELLED' &&
      effectiveStatus !== 'EXPIRED',
    canSuspendSubscription: isEffectivelyActiveOrTrial,
    canRestoreSubscription: isSuspended,
  };
}

export function formatRestoreOutcomeMessage(result: AdminSubscriptionMutationResultDto): string {
  const { status, effectiveStatus } = result.subscription;
  if (status === 'EXPIRED' || status === 'CANCELLED') {
    return `Subscription restoration completed. Because the period or scheduled cancellation boundary had passed, the backend resolved the subscription status to ${status} (effective status: ${effectiveStatus}).`;
  }
  return `Subscription restored cleanly to ${status} (effective status: ${effectiveStatus}). Organization operational status (${result.organization.status}) was not modified.`;
}

export type PlatformAdminMutationType =
  | 'updateOrganizationStatus'
  | 'assignPlan'
  | 'renewSubscription'
  | 'cancelSubscription'
  | 'scheduleSubscriptionCancellation'
  | 'suspendSubscription'
  | 'restoreSubscription';

export function getLifecycleInvalidationKeys(
  organizationId: string,
  options: {
    affectsOverviewAndDirectory?: boolean;
    affectsPlanCounts?: boolean;
  } = {}
): readonly (readonly unknown[])[] {
  const keys: Array<readonly unknown[]> = [
    platformAdminKeys.organizationDetail(organizationId),
    platformAdminKeys.organizationSubscriptionsRoot(organizationId),
    platformAdminKeys.auditLogsRoot(),
  ];

  if (options.affectsOverviewAndDirectory) {
    keys.push(platformAdminKeys.overview(), platformAdminKeys.organizationsListRoot());
  }

  if (options.affectsPlanCounts) {
    keys.push(platformAdminKeys.plansRoot());
  }

  return keys;
}

export function getInvalidationKeysForMutation(
  mutation: PlatformAdminMutationType,
  organizationId: string
): readonly (readonly unknown[])[] {
  switch (mutation) {
    case 'updateOrganizationStatus':
      return getLifecycleInvalidationKeys(organizationId, {
        affectsOverviewAndDirectory: true,
        affectsPlanCounts: false,
      });
    case 'assignPlan':
    case 'renewSubscription':
      return getLifecycleInvalidationKeys(organizationId, {
        affectsOverviewAndDirectory: false,
        affectsPlanCounts: true,
      });
    case 'cancelSubscription':
    case 'scheduleSubscriptionCancellation':
    case 'suspendSubscription':
    case 'restoreSubscription':
      return getLifecycleInvalidationKeys(organizationId, {
        affectsOverviewAndDirectory: false,
        affectsPlanCounts: false,
      });
  }
}

export function formatPriceFromCents(cents: number, currency: string): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatDateTimeOrDash(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString();
}
