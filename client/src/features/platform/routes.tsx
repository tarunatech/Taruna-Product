import { RouteObject } from 'react-router-dom';
import { PlatformDashboardPage } from './pages/PlatformDashboardPage';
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
    element: <PlatformDashboardPage />,
  },
  {
    path: 'platform/organizations',
    element: <OrganizationsPage />,
  },
  {
    path: 'platform/roles',
    element: <RolesPage />,
  },
  {
    path: 'platform/members',
    element: <MembersPage />,
  },
  {
    path: 'platform/settings',
    element: <SettingsPage />,
  },
  {
    path: 'platform/notifications',
    element: <NotificationsPage />,
  },
  {
    path: 'platform/audit-logs',
    element: <AuditLogsPage />,
  },
  {
    path: 'platform/activities',
    element: <ActivitiesPage />,
  },
  {
    path: 'platform/modules',
    element: <ModuleRegistryPage />,
  },
];
