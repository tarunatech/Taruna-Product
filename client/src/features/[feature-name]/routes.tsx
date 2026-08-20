import { RouteObject } from 'react-router-dom';
import { FeatureListPage } from './pages/FeatureListPage';
import { FeatureDetailPage } from './pages/FeatureDetailPage';

export const featureRoutes: RouteObject[] = [
  {
    path: 'features',
    element: <FeatureListPage />,
  },
  {
    path: 'features/:id',
    element: <FeatureDetailPage />,
  },
];
