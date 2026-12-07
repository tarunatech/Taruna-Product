import type {
  AdminOrganizationSubscriptionsQuery,
  ListAdminPlansQuery,
  ListGlobalAuditLogsQuery,
  PlatformOrganizationListQuery,
} from '../types/platformAdmin.types';

export function normalizeOrgListQuery(query: PlatformOrganizationListQuery = {}) {
  return {
    page: query.page ?? 1,
    limit: query.limit ?? 20,
    search: query.search?.trim() || '',
    status: query.status || '',
  };
}

export function normalizeOrgSubscriptionsQuery(query: AdminOrganizationSubscriptionsQuery = {}) {
  return {
    page: query.page ?? 1,
    limit: query.limit ?? 10,
  };
}

export function normalizePlansQuery(query: ListAdminPlansQuery = {}) {
  return {
    page: query.page ?? 1,
    limit: query.limit ?? 50,
    isActive: query.isActive === undefined ? 'all' : String(query.isActive),
    isPublic: query.isPublic === undefined ? 'all' : String(query.isPublic),
    search: query.search?.trim() || '',
  };
}

export function normalizeAuditLogsQuery(query: ListGlobalAuditLogsQuery = {}) {
  return {
    page: query.page ?? 1,
    limit: query.limit ?? 20,
    targetType: query.targetType || '',
    targetOrganizationId: query.targetOrganizationId?.trim() || '',
    actorUserId: query.actorUserId?.trim() || '',
    action: query.action?.trim() || '',
    from: query.from?.trim() || '',
    to: query.to?.trim() || '',
  };
}

export const platformAdminKeys = {
  all: ['platform', 'admin'] as const,
  overview: () => ['platform', 'admin', 'overview'] as const,
  organizationsListRoot: () => ['platform', 'admin', 'organizations', 'list'] as const,
  organizations: (query: PlatformOrganizationListQuery = {}) =>
    ['platform', 'admin', 'organizations', 'list', normalizeOrgListQuery(query)] as const,
  organizationDetail: (organizationId: string) =>
    ['platform', 'admin', 'organization-detail', organizationId] as const,
  organizationSubscriptionsRoot: (organizationId: string) =>
    ['platform', 'admin', 'organization-subscriptions', organizationId] as const,
  organizationSubscriptions: (
    organizationId: string,
    query: AdminOrganizationSubscriptionsQuery = {}
  ) =>
    [
      'platform',
      'admin',
      'organization-subscriptions',
      organizationId,
      normalizeOrgSubscriptionsQuery(query),
    ] as const,
  plansRoot: () => ['platform', 'admin', 'plans'] as const,
  plans: (query: ListAdminPlansQuery = {}) =>
    ['platform', 'admin', 'plans', normalizePlansQuery(query)] as const,
  planDetail: (planId: string) => ['platform', 'admin', 'plan-detail', planId] as const,
  auditLogsRoot: () => ['platform', 'admin', 'audit-logs'] as const,
  auditLogsPreview: (limit = 6) =>
    ['platform', 'admin', 'audit-logs', 'preview', { limit }] as const,
  auditLogs: (query: ListGlobalAuditLogsQuery = {}) =>
    ['platform', 'admin', 'audit-logs', normalizeAuditLogsQuery(query)] as const,
};
