import type {
  GlobalAuditPreviewItemDto,
  GlobalAuditTargetType,
  GlobalPlatformOverview,
  PlatformOverviewCurrencyMrrItem,
  SubscriptionStatus,
} from '../types/platformAdmin.types';

export const RECENT_AUDIT_PREVIEW_LIMIT = 6;
export const MAX_AUDIT_REASON_PREVIEW_CHARS = 120;

export interface SubscriptionStatusDisplayMeta {
  status: SubscriptionStatus;
  label: string;
  badgeVariant: 'primary' | 'success' | 'warning' | 'danger' | 'neutral';
}

export const SUBSCRIPTION_STATUS_DISPLAY_ORDER: readonly SubscriptionStatusDisplayMeta[] = [
  { status: 'ACTIVE', label: 'Active', badgeVariant: 'success' },
  { status: 'TRIALING', label: 'Trialing', badgeVariant: 'primary' },
  { status: 'EXPIRED', label: 'Expired', badgeVariant: 'warning' },
  { status: 'CANCELLED', label: 'Cancelled', badgeVariant: 'neutral' },
  { status: 'SUSPENDED', label: 'Suspended', badgeVariant: 'danger' },
] as const;

const AUDIT_ACTION_DESCRIPTIONS: Record<string, string> = {
  ORGANIZATION_SUSPENDED: 'Suspended organization access globally',
  ORGANIZATION_REACTIVATED: 'Reactivated global organization access',
  PLAN_CREATED: 'Created a new subscription plan',
  PLAN_UPDATED: 'Updated subscription plan configuration',
  PLAN_ACTIVATED: 'Activated subscription plan',
  PLAN_DEACTIVATED: 'Deactivated subscription plan',
  SUBSCRIPTION_ASSIGNED: 'Assigned subscription plan to organization',
  SUBSCRIPTION_RENEWED: 'Renewed organization subscription period',
  SUBSCRIPTION_CANCELLED: 'Cancelled organization subscription',
  SUBSCRIPTION_CANCELLATION_SCHEDULED: 'Scheduled subscription end-of-period cancellation',
  SUBSCRIPTION_SUSPENDED: 'Suspended organization subscription',
  SUBSCRIPTION_RESTORED: 'Restored organization subscription',
  ENTITLEMENT_OVERRIDE_UPDATED: 'Updated manual module entitlement override',
  ENTITLEMENT_REVERTED_TO_PLAN: 'Reverted module entitlement to plan baseline',
};

export function getAuditTargetBadgeVariant(
  targetType: GlobalAuditTargetType
): 'primary' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (targetType) {
    case 'ORGANIZATION':
      return 'primary';
    case 'SUBSCRIPTION':
      return 'success';
    case 'PLAN':
      return 'neutral';
    case 'ENTITLEMENT':
      return 'warning';
  }
}

export function formatAuditPreviewDescription(
  log: Pick<GlobalAuditPreviewItemDto, 'action' | 'targetType' | 'reason'>
): {
  headline: string;
  reasonPreview: string | null;
} {
  const normalizedAction = log.action?.trim() || 'UNKNOWN_ACTION';
  const known = AUDIT_ACTION_DESCRIPTIONS[normalizedAction];
  const headline =
    known ||
    normalizedAction
      .toLowerCase()
      .split('_')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');

  const trimmedReason = log.reason?.trim() || '';
  if (!trimmedReason) {
    return { headline, reasonPreview: null };
  }

  const reasonPreview =
    trimmedReason.length > MAX_AUDIT_REASON_PREVIEW_CHARS
      ? `${trimmedReason.slice(0, MAX_AUDIT_REASON_PREVIEW_CHARS)}...`
      : trimmedReason;

  return { headline, reasonPreview };
}

export function getSafeNormalUsersCount(
  overview: Pick<GlobalPlatformOverview, 'totalUsers' | 'platformOwnersCount'> &
    Partial<Pick<GlobalPlatformOverview, 'normalUsersCount'>>
): number {
  if (typeof overview.normalUsersCount === 'number' && Number.isFinite(overview.normalUsersCount)) {
    return Math.max(0, overview.normalUsersCount);
  }
  return Math.max(0, overview.totalUsers - overview.platformOwnersCount);
}

export function getSortedCurrencyMrr(
  items: readonly PlatformOverviewCurrencyMrrItem[] | undefined | null
): PlatformOverviewCurrencyMrrItem[] {
  if (!Array.isArray(items)) {
    return [];
  }
  return [...items]
    .filter((item) => item && typeof item.currency === 'string' && item.currency.trim() !== '')
    .sort((a, b) => a.currency.localeCompare(b.currency));
}
