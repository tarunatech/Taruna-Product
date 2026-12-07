import { RouteObject } from 'react-router-dom';
import { RoutePermissionGuard } from '@/components/common/RequirePermission';
import { PlatformOwnerRouteGuard } from '@/components/common/RequirePlatformRole';
import { PlatformDashboardPage } from './pages/PlatformDashboardPage';
import { PlatformAdminConsolePage } from './pages/PlatformAdminConsolePage';
import { PlatformAdminOrganizationDetailPage } from './pages/PlatformAdminOrganizationDetailPage';
import { PlatformAdminPlansPage } from './pages/PlatformAdminPlansPage';
import { PlatformAdminAuditLogsPage } from './pages/PlatformAdminAuditLogsPage';
import { TenantSubscriptionPage } from './pages/TenantSubscriptionPage';
import { OrganizationsPage } from './modules/organizations/pages/OrganizationsPage';
import { RolesPage } from './modules/rbac/pages/RolesPage';
import { MembersPage } from './modules/rbac/pages/MembersPage';
import { SettingsPage } from './modules/settings/pages/SettingsPage';
import { NotificationsPage } from './modules/notifications/pages/NotificationsPage';
import { AuditLogsPage } from './modules/audit/pages/AuditLogsPage';
import { ActivitiesPage } from './modules/activities/pages/ActivitiesPage';
import { ModuleRegistryPage } from './modules/module-registry/pages/ModuleRegistryPage';

// Note: Mounted under /app/platform/* and /platform-admin/* to avoid colliding with the public /platform marketing route
export const platformRoutes: RouteObject[] = [
  {
    path: 'platform',
    element: (
      <RoutePermissionGuard permission="platform.organization.view">
        <PlatformDashboardPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/organizations',
    element: <OrganizationsPage />,
  },
  {
    // Intentionally omits RoutePermissionGuard so suspended-org Owners reach recovery details
    // without depending on /me/permissions; backend requireOrganizationOwnerRecovery authorizes.
    path: 'platform/subscription',
    element: <TenantSubscriptionPage />,
  },
  {
    path: 'platform/roles',
    element: (
      <RoutePermissionGuard permission="platform.role.view">
        <RolesPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/members',
    element: (
      <RoutePermissionGuard permission="platform.member.view">
        <MembersPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/settings',
    element: (
      <RoutePermissionGuard permission="platform.settings.view">
        <SettingsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/notifications',
    element: (
      <RoutePermissionGuard permission="platform.notification.view">
        <NotificationsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/audit-logs',
    element: (
      <RoutePermissionGuard permission="platform.audit.view">
        <AuditLogsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/activities',
    element: (
      <RoutePermissionGuard permission="platform.activity.view">
        <ActivitiesPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/modules',
    element: (
      <RoutePermissionGuard anyPermission={['platform.settings.view', 'platform.role.view']}>
        <ModuleRegistryPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'platform/admin',
    element: (
      <PlatformOwnerRouteGuard>
        <PlatformAdminConsolePage />
      </PlatformOwnerRouteGuard>
    ),
  },
  {
    path: 'platform/admin/organizations',
    element: (
      <PlatformOwnerRouteGuard>
        <PlatformAdminConsolePage />
      </PlatformOwnerRouteGuard>
    ),
  },
  {
    path: 'platform/admin/organizations/:organizationId',
    element: (
      <PlatformOwnerRouteGuard>
        <PlatformAdminOrganizationDetailPage />
      </PlatformOwnerRouteGuard>
    ),
  },
  {
    path: 'platform/admin/plans',
    element: (
      <PlatformOwnerRouteGuard>
        <PlatformAdminPlansPage />
      </PlatformOwnerRouteGuard>
    ),
  },
  {
    path: 'platform/admin/audit-logs',
    element: (
      <PlatformOwnerRouteGuard>
        <PlatformAdminAuditLogsPage />
      </PlatformOwnerRouteGuard>
    ),
  },
];
