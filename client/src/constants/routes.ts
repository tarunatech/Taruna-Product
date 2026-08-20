export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  FEATURES: '/features',
  FEATURE_DETAIL: (id: string = ':id') => `/features/${id}`,
  SETTINGS: '/settings',
} as const;
