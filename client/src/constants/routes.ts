export const ROUTES = {
  // Public Marketing Site
  HOME: '/',
  PLATFORM: '/platform',
  SOLUTIONS: '/solutions',
  INDUSTRIES: '/industries',
  PRICING: '/pricing',
  RESOURCES: '/resources',
  CONTACT: '/contact',

  // Authentication
  LOGIN: '/login',
  REGISTER: '/register',

  // Authenticated ERP Application
  DASHBOARD: '/dashboard',
  FEATURES: '/features',
  FEATURE_DETAIL: (id: string = ':id') => `/features/${id}`,
  SETTINGS: '/settings',
} as const;

