import type { PaginationMeta } from '@/types/common';

// ─── Organization Types ──────────────────────────────────────────────────────
export type OrganizationStatus = 'ACTIVE' | 'SUSPENDED';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UserOrganization extends Organization {
  membershipStatus: string;
  joinedAt: string;
}

export interface SuspendedOwnerOrganization {
  id: string;
  name: string;
  slug: string;
  status: 'SUSPENDED';
}

export type DiscoverableUserOrganization = UserOrganization | SuspendedOwnerOrganization;

export type TenantBillingCycle = 'TRIAL' | 'MONTHLY' | 'YEARLY' | 'LEGACY';

export type TenantSubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUSPENDED';

export type TenantEffectiveSubscriptionStatus =
  | TenantSubscriptionStatus
  | 'MISSING'
  | 'INVALID';

export type TenantEntitlementSource = 'PLAN' | 'TRIAL' | 'ADDON' | 'MANUAL_OVERRIDE';

export type TenantRecoveryEffectiveState =
  | 'TRIALING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUBSCRIPTION_SUSPENDED'
  | 'ORGANIZATION_SUSPENDED'
  | 'MISSING';

export interface TenantEntitlementSummaryDto {
  productKey: 'ERP' | 'E-COMMERCE' | 'WEBSITE' | string;
  moduleKey: string;
  isEnabled: boolean;
  source: TenantEntitlementSource | null;
}

export interface TenantSubscriptionDetailDto {
  planCode: string;
  planName: string;
  billingCycle: TenantBillingCycle;
  currency: string;
  priceCents: number;
  status: TenantSubscriptionStatus;
  effectiveStatus: 'TRIALING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'SUSPENDED';
  cancelAtPeriodEnd: boolean;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancellationRequestedAt: string | null;
  cancellationEffectiveAt: string | null;
  daysRemaining: number | null;
}

export interface TenantSubscriptionRecoveryDto {
  effectiveState: TenantRecoveryEffectiveState;
  canAccessWorkspace: boolean;
  blockCode: string | null;
  summaryMessage: string;
  nextSteps: string[];
  reason: string | null;
  requiresPlatformAdminSupport: boolean;
  isLegacyActive: boolean;
  isTrialing: boolean;
  isScheduledForCancellation: boolean;
}

export interface TenantSubscriptionSummaryDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: OrganizationStatus | string;
  };
  enforcementEnabled: boolean;
  effectiveStatus: TenantEffectiveSubscriptionStatus;
  subscription: TenantSubscriptionDetailDto | null;
  entitlements: TenantEntitlementSummaryDto[];
  recovery: TenantSubscriptionRecoveryDto;
}

export interface TenantSubscriptionHistoryItemDto {
  planCode: string;
  planName: string;
  billingCycle: TenantBillingCycle;
  currency: string;
  priceCents: number;
  status: TenantSubscriptionStatus;
  isCurrent: boolean;
  cancelAtPeriodEnd: boolean;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancellationRequestedAt: string | null;
  cancellationEffectiveAt: string | null;
  createdAt: string;
}

export interface TenantSubscriptionHistoryQuery {
  page?: number;
  limit?: number;
}

export type { PaginationMeta };

export interface TenantSubscriptionHistoryResult {
  items: TenantSubscriptionHistoryItemDto[];
  meta: PaginationMeta;
}

export interface EntitlementPairDto {
  productKey: 'ERP' | 'E-COMMERCE' | 'WEBSITE' | string;
  moduleKey: string;
}

export interface MemberModuleEntitlementDto {
  productKey: 'ERP' | 'E-COMMERCE' | 'WEBSITE' | string;
  moduleKey: string;
  isEnabled: boolean;
  isAccessible: boolean;
}

export interface MemberWorkspaceEntitlementsDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: TenantEffectiveSubscriptionStatus;
  modules: MemberModuleEntitlementDto[];
}

export interface CreateOrganizationInput {
  name: string;
  slug?: string;
  currency?: string;
  timezone?: string;
  selectedModules?: EntitlementPairDto[];
}

// ─── RBAC Types ──────────────────────────────────────────────────────────────
export interface Permission {
  id: string;
  key: string;
  name: string;
  description: string | null;
  module: string;
  resource: string;
  action: string;
  createdAt: string;
}

export interface Role {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleInput {
  name: string;
  slug?: string;
  description?: string;
  permissions?: string[];
}

export interface UpdateRoleInput {
  id: string;
  name?: string;
  description?: string;
}

export interface MemberUserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface MemberRoleSummary {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  status: string;
  joinedAt: string;
  user: MemberUserSummary;
  roles: MemberRoleSummary[];
}

// ─── Platform Services Pagination Envelope (ApiResponse.list) ────────────────
export interface PlatformListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PlatformListResponse<T> {
  items: T[];
  meta: PlatformListMeta;
}

// ─── Settings Types ──────────────────────────────────────────────────────────
export type PlatformSettingsMap = Record<string, unknown>;

export interface UpdateSettingInput {
  key: string;
  module: string;
  value: unknown;
}

// ─── Notification Types ──────────────────────────────────────────────────────
export interface PlatformNotification {
  id: string;
  organizationId: string;
  recipientUserId: string;
  title: string;
  body: string;
  type: string;
  channel: string;
  priority: string;
  isRead: boolean;
  readAt: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

// ─── Audit Log Types ─────────────────────────────────────────────────────────
export interface AuditLog {
  id: string;
  organizationId: string;
  actorUserId?: string | null;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  correlationId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export interface AuditLogQuery {
  module?: string;
  entityType?: string;
  entityId?: string;
  actorUserId?: string;
  action?: string;
  page?: number;
  limit?: number;
}

// ─── Activity Types ──────────────────────────────────────────────────────────
export interface PlatformActivity {
  id: string;
  organizationId: string;
  actorUserId?: string | null;
  module: string;
  entityType: string;
  entityId: string;
  activityType: string;
  title: string;
  description?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface PlatformActivityQuery {
  module?: string;
  entityType?: string;
  entityId?: string;
  activityType?: string;
  page?: number;
  limit?: number;
}

// ─── Platform Module Registry Types ──────────────────────────────────────────
export interface PlatformModuleInfo {
  id: string;
  name: string;
  version: string;
  description?: string;
  status: string;
  dependencies?: string[];
  permissionsCount?: number;
}
