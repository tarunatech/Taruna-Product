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
  CRM: '/crm',
  CRM_LEADS: '/crm/leads',
  CRM_LEAD_DETAIL: (id: string = ':id') => `/crm/leads/${id}`,
  CRM_OPPORTUNITIES: '/crm/opportunities',
  CRM_CONTACTS: '/crm/contacts',
  CRM_ACTIVITIES: '/crm/activities',
  CRM_FOLLOWUPS: '/crm/followups',
  SALES: '/sales',
  SALES_CUSTOMERS: '/sales/customers',
  SALES_QUOTATIONS: '/sales/quotations',
  SALES_ORDERS: '/sales/orders',
  SALES_INVOICES: '/sales/invoices',
  SALES_PAYMENTS: '/sales/payments',
  PLATFORM_HOME: '/app/platform',
  PLATFORM_ORGANIZATIONS: '/app/platform/organizations',
  PLATFORM_ROLES: '/app/platform/roles',
  PLATFORM_MEMBERS: '/app/platform/members',
  PLATFORM_SETTINGS: '/app/platform/settings',
  PLATFORM_NOTIFICATIONS: '/app/platform/notifications',
  PLATFORM_AUDIT_LOGS: '/app/platform/audit-logs',
  PLATFORM_ACTIVITIES: '/app/platform/activities',
  PLATFORM_MODULES: '/app/platform/modules',
  FEATURES: '/features',
  FEATURE_DETAIL: (id: string = ':id') => `/features/${id}`,
  SETTINGS: '/settings',
} as const;

