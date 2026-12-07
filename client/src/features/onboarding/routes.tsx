import { RouteObject } from 'react-router-dom';
import { ChooseAppsPage } from './pages/ChooseAppsPage';
import { BusinessInfoPage } from './pages/BusinessInfoPage';
import { WorkspaceReadyPage } from './pages/WorkspaceReadyPage';
import { CustomerWorkspacePage } from './pages/CustomerWorkspacePage';

export const onboardingRoutes: RouteObject[] = [
  {
    path: '/onboarding/apps',
    element: <ChooseAppsPage />,
  },
  {
    path: '/onboarding/get-started',
    element: <BusinessInfoPage />,
  },
  {
    path: '/onboarding/ready',
    element: <WorkspaceReadyPage />,
  },
  {
    path: '/workspace',
    element: <CustomerWorkspacePage />,
  },
];
