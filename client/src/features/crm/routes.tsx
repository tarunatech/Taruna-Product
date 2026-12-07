import { RouteObject } from 'react-router-dom';
import { RoutePermissionGuard } from '@/components/common/RequirePermission';
import { CrmDashboardPage } from './pages/CrmDashboardPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { ContactsPage } from './pages/ContactsPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { FollowupsPage } from './pages/FollowupsPage';

export const crmRoutes: RouteObject[] = [
  {
    path: 'crm',
    element: (
      <RoutePermissionGuard permission="crm.dashboard.view">
        <CrmDashboardPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'crm/leads',
    element: (
      <RoutePermissionGuard permission="crm.leads.view">
        <LeadsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'crm/leads/:id',
    element: (
      <RoutePermissionGuard permission="crm.leads.view">
        <LeadDetailPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'crm/opportunities',
    element: (
      <RoutePermissionGuard permission="crm.opportunities.view">
        <OpportunitiesPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'crm/contacts',
    element: (
      <RoutePermissionGuard permission="crm.contacts.view">
        <ContactsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'crm/activities',
    element: (
      <RoutePermissionGuard permission="crm.activities.view">
        <ActivitiesPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'crm/followups',
    element: (
      <RoutePermissionGuard permission="crm.followups.view">
        <FollowupsPage />
      </RoutePermissionGuard>
    ),
  },
];
