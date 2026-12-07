import type { PaginationMeta } from '@/types/common';
import type { ExtractedApiError } from '@/utils/apiError';

export type { PaginationMeta };

export type PlatformOrganizationStatus = 'ACTIVE' | 'SUSPENDED';

export type SubscriptionIntegrityStatus = 'VALID' | 'MISSING' | 'CORRUPT';

export type SubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUSPENDED';

export type EffectiveSubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUSPENDED'
  | 'MISSING'
  | 'INVALID';

export type BillingCycle = 'TRIAL' | 'MONTHLY' | 'YEARLY' | 'LEGACY';

export type PreSuspensionStatus = 'TRIALING' | 'ACTIVE';

export type EntitlementSource = 'PLAN' | 'TRIAL' | 'ADDON' | 'MANUAL_OVERRIDE';

export type GlobalAuditTargetType =
  | 'PLAN'
  | 'SUBSCRIPTION'
  | 'ENTITLEMENT'
  | 'ORGANIZATION';

export interface PlatformOverviewCurrencyMrrItem {
  currency: string;
  estimatedMonthlyCents: number;
  activePaidSubscriptionsCount: number;
}

export interface GlobalPlatformOverview {
  totalOrganizations: number;
  activeOrganizations: number;
  suspendedOrganizations: number;
  totalUsers: number;
  platformOwnersCount: number;
  normalUsersCount: number;
  registeredModulesCount: number;
  subscriptions: {
    byStatus: {
      TRIALING: number;
      ACTIVE: number;
      EXPIRED: number;
      CANCELLED: number;
      SUSPENDED: number;
    };
    organizationsWithoutCurrent: number;
    trialsExpiringSoonCount: number;
    trialsExpiringWindowDays: number;
  };
  plans: {
    total: number;
    active: number;
    public: number;
  };
  estimatedContractMrrByCurrency: PlatformOverviewCurrencyMrrItem[];
  generatedAt: string;
}

export interface PlatformOrganizationActiveModule {
  productKey: string;
  moduleKey: string;
}

export interface PlatformOrganizationListItem {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  status: PlatformOrganizationStatus;
  memberCount: number;
  activeModules?: PlatformOrganizationActiveModule[];
  createdAt: string;
  updatedAt: string;
}

export interface PlatformOrganizationListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: PlatformOrganizationStatus;
}

export interface PlatformOrganizationListResult {
  items: PlatformOrganizationListItem[];
  meta: PaginationMeta;
}

export interface PlatformAdminMutationInput {
  reason: string;
}

export interface UpdatePlatformOrganizationStatusInput extends PlatformAdminMutationInput {
  organizationId: string;
  status: PlatformOrganizationStatus;
}

export interface PlatformOrganizationStatusResult {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  status: PlatformOrganizationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrgMemberRoleSummary {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
}

export interface AdminOrgMemberSummaryDto {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  userStatus: string;
  membershipStatus: string;
  joinedAt: string;
  roles: AdminOrgMemberRoleSummary[];
}

export interface SubscriptionIntegrityDto {
  status: SubscriptionIntegrityStatus;
  valid: boolean;
  code: string | null;
  message: string | null;
}

export interface AdminOrgSubscriptionSummaryDto {
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
  priceCents: number;
  status: SubscriptionStatus;
  effectiveStatus: EffectiveSubscriptionStatus;
  cancelAtPeriodEnd: boolean;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancellationRequestedAt: string | null;
  cancellationEffectiveAt: string | null;
  createdAt: string;
}

export interface AdminOrgSubscriptionHistoryItemDto {
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
  priceCents: number;
  status: SubscriptionStatus;
  isCurrent: boolean;
  cancelAtPeriodEnd: boolean;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancellationRequestedAt: string | null;
  cancellationEffectiveAt: string | null;
  endedAt: string | null;
  suspendedAt: string | null;
  supersededAt: string | null;
  createdAt: string;
}

export interface AdminOrgEntitlementDto {
  id: string;
  productKey: string;
  moduleKey: string;
  isEnabled: boolean;
  source: EntitlementSource | string;
  overrideReason: string | null;
  updatedByUserId: string | null;
  updatedAt: string;
  planDefaultEnabled: boolean | null;
}

export interface OverrideOrganizationEntitlementInput extends PlatformAdminMutationInput {
  organizationId: string;
  productKey: string;
  moduleKey: string;
  isEnabled: boolean;
}

export interface ResetOrganizationEntitlementInput extends PlatformAdminMutationInput {
  organizationId: string;
  productKey: string;
  moduleKey: string;
}

export interface AdminEntitlementMutationResultDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: PlatformOrganizationStatus;
  };
  subscription: {
    id: string;
    planCode: string;
    planName: string;
    billingCycle: BillingCycle | string;
    status: SubscriptionStatus | string;
    effectiveStatus: EffectiveSubscriptionStatus;
    blocksWorkspaceAccess: boolean;
  };
  accessNotice: string | null;
  entitlement: AdminOrgEntitlementDto;
  entitlements: AdminOrgEntitlementDto[];
}

export interface GlobalAuditPreviewItemDto {
  id: string;
  actorUserId: string | null;
  actorEmailSnapshot: string | null;
  action: string;
  targetType: GlobalAuditTargetType;
  targetOrganizationId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface GlobalAuditLogItemDto {
  id: string;
  actorUserId: string | null;
  actorEmailSnapshot: string | null;
  actorPlatformRole: string;
  action: string;
  targetType: GlobalAuditTargetType;
  targetId: string;
  targetOrganizationId: string | null;
  reason: string | null;
  correlationId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AdminOrgDetailDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    timezone: string;
    status: PlatformOrganizationStatus;
    createdAt: string;
    updatedAt: string;
  };
  membershipSummary: {
    totalMembers: number;
    activeMembers: number;
    owners: AdminOrgMemberSummaryDto[];
    members: AdminOrgMemberSummaryDto[];
  };
  subscriptionIntegrity: SubscriptionIntegrityDto;
  currentSubscription: AdminOrgSubscriptionSummaryDto | null;
  entitlements: AdminOrgEntitlementDto[];
  subscriptionHistory: AdminOrgSubscriptionHistoryItemDto[];
  recentAuditLogs: GlobalAuditLogItemDto[];
}

export interface AdminSubscriptionDetailDto {
  id: string;
  planId: string;
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
  priceCents: number;
  trialDays: number;
  status: SubscriptionStatus;
  effectiveStatus: EffectiveSubscriptionStatus;
  preSuspensionStatus: PreSuspensionStatus | null;
  isCurrent: boolean;
  cancelAtPeriodEnd: boolean;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancellationRequestedAt: string | null;
  cancellationEffectiveAt: string | null;
  endedAt: string | null;
  suspendedAt: string | null;
  supersededAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrganizationSubscriptionsData {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: PlatformOrganizationStatus;
  };
  integrity: SubscriptionIntegrityDto;
  currentSubscription: AdminSubscriptionDetailDto | null;
  effectiveStatus: EffectiveSubscriptionStatus;
  history: AdminSubscriptionDetailDto[];
}

export interface AdminOrganizationSubscriptionsQuery {
  page?: number;
  limit?: number;
}

export interface AdminOrganizationSubscriptionsResult {
  data: AdminOrganizationSubscriptionsData;
  meta: PaginationMeta;
}

export interface AdminSubscriptionMutationResultDto {
  organization: {
    id: string;
    name: string;
    slug: string;
    status: PlatformOrganizationStatus;
  };
  subscription: AdminSubscriptionDetailDto;
}

export interface AssignPlanInput extends PlatformAdminMutationInput {
  organizationId: string;
  planId: string;
  billingCycle: 'MONTHLY' | 'YEARLY' | 'TRIAL';
  startAt?: string;
  periodEnd?: string;
}

export interface RenewSubscriptionInput extends PlatformAdminMutationInput {
  organizationId: string;
  planId?: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  startAt?: string;
  periodEnd?: string;
}

export interface OrganizationSubscriptionReasonActionInput extends PlatformAdminMutationInput {
  organizationId: string;
}

export type SupportedCurrency = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'AUD' | 'CAD';

export type PlanLimitValue = number | boolean | string | null;

export type PlanLimitsMap = Record<string, PlanLimitValue>;

export interface PlanEntitlementPair {
  productKey: string;
  moduleKey: string;
}

export interface AdminPlanDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  currency: string;
  priceMonthlyCents: number;
  priceYearlyCents: number;
  trialDays: number;
  defaultEntitlements: PlanEntitlementPair[];
  limits: Record<string, unknown>;
  isActive: boolean;
  isDefaultTrial: boolean;
  isPublic: boolean;
  isSystemPlan: boolean;
  activeSubscriberCount: number;
  totalSubscriberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ListAdminPlansQuery {
  page?: number;
  limit?: number;
  isActive?: boolean;
  isPublic?: boolean;
  search?: string;
}

export interface AdminPlanListResult {
  items: AdminPlanDto[];
  meta: PaginationMeta;
}

export interface CreateAdminPlanInput {
  code: string;
  name: string;
  description?: string | null;
  currency: SupportedCurrency;
  priceMonthlyCents: number;
  priceYearlyCents: number;
  trialDays: number;
  defaultEntitlements: PlanEntitlementPair[];
  limits?: PlanLimitsMap;
  isPublic: boolean;
  reason: string;
}

export interface UpdateAdminPlanBody {
  name?: string;
  description?: string | null;
  currency?: SupportedCurrency;
  priceMonthlyCents?: number;
  priceYearlyCents?: number;
  trialDays?: number;
  defaultEntitlements?: PlanEntitlementPair[];
  limits?: PlanLimitsMap;
  isPublic?: boolean;
  reason: string;
}

export interface UpdateAdminPlanInput {
  planId: string;
  payload: UpdateAdminPlanBody;
}

export interface TogglePlanStatusInput {
  planId: string;
  reason: string;
}

export interface ListGlobalAuditLogsQuery {
  page?: number;
  limit?: number;
  targetType?: GlobalAuditTargetType;
  targetOrganizationId?: string;
  actorUserId?: string;
  action?: string;
  from?: string;
  to?: string;
}

export interface GlobalAuditLogListResult {
  items: GlobalAuditLogItemDto[];
  meta: PaginationMeta;
}

export type PlatformAdminApiError = ExtractedApiError;
