import { RouteObject } from 'react-router-dom';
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
    element: <CrmDashboardPage />,
  },
  {
    path: 'crm/leads',
    element: <LeadsPage />,
  },
  {
    path: 'crm/leads/:id',
    element: <LeadDetailPage />,
  },
  {
    path: 'crm/opportunities',
    element: <OpportunitiesPage />,
  },
  {
    path: 'crm/contacts',
    element: <ContactsPage />,
  },
  {
    path: 'crm/activities',
    element: <ActivitiesPage />,
  },
  {
    path: 'crm/followups',
    element: <FollowupsPage />,
  },
];
