import {
  Globe,
  ShoppingCart,
  Building2,
  Users,
  Shield,
  Settings,
  Briefcase,
  TrendingUp,
  ShoppingBag,
  UserCheck,
  Package,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import type { EntitlementPairDto } from '@/features/platform/types/platform.types';
import type {
  OnboardingCategory,
  OnboardingModuleAvailability,
  OnboardingModuleId,
} from '../types/onboarding.types';

export interface ErpModuleCatalogItem {
  id: OnboardingModuleId;
  name: string;
  category: OnboardingCategory;
  description: string;
  icon: LucideIcon;
  accentColor: string;
  route: string;
  submodules: string[];
  availabilityStatus: OnboardingModuleAvailability;
  availabilityLabel?: string;
}

export const ONBOARDING_CATEGORIES: OnboardingCategory[] = [
  'Web & E-Commerce',
  'Sales & CRM',
  'Purchase & Supply Chain',
  'Human Resources',
  'Platform & Administration',
];

export const ERP_MODULE_CATALOG: ErpModuleCatalogItem[] = [
  {
    id: 'website',
    name: 'Website',
    category: 'Web & E-Commerce',
    description: 'Company website, landing pages, CMS, and SEO-ready public presence.',
    icon: Globe,
    accentColor: '#2563eb',
    route: ROUTES.HOME,
    submodules: ['Landing Pages', 'Content & SEO', 'Contact Forms'],
    availabilityStatus: 'preview',
    availabilityLabel: 'Preview / Site',
  },
  {
    id: 'ecommerce',
    name: 'E-Commerce',
    category: 'Web & E-Commerce',
    description: 'Online storefront, product catalog, shopping cart, and online checkout (workspace UI coming soon).',
    icon: ShoppingCart,
    accentColor: '#0284c7',
    route: ROUTES.WORKSPACE,
    submodules: ['Online Storefront', 'Product Catalog', 'Cart & Checkout'],
    availabilityStatus: 'preview',
    availabilityLabel: 'Preview / API Pending',
  },
  {
    id: 'crm',
    name: 'CRM',
    category: 'Sales & CRM',
    description: 'Manage leads, opportunities, contacts, activities, and follow-up pipelines.',
    icon: Briefcase,
    accentColor: '#2563eb',
    route: ROUTES.CRM,
    submodules: ['Leads', 'Opportunities', 'Contacts', 'Activities', 'Follow-ups'],
    availabilityStatus: 'live',
  },
  {
    id: 'sales',
    name: 'Sales',
    category: 'Sales & CRM',
    description: 'End-to-end customer management, quotations, sales orders, invoices, and payments.',
    icon: TrendingUp,
    accentColor: '#0284c7',
    route: ROUTES.SALES,
    submodules: ['Customers', 'Quotations', 'Sales Orders', 'Invoices', 'Payments'],
    availabilityStatus: 'live',
  },
  {
    id: 'purchase',
    name: 'Purchase',
    category: 'Purchase & Supply Chain',
    description: 'Streamline suppliers, purchase requests, purchase orders, goods receipts, and bills.',
    icon: ShoppingBag,
    accentColor: '#0d9488',
    route: ROUTES.PURCHASE,
    submodules: ['Suppliers', 'Purchase Requests', 'Purchase Orders', 'Goods Receipts', 'Supplier Bills'],
    availabilityStatus: 'live',
  },
  {
    id: 'inventory',
    name: 'Inventory',
    category: 'Purchase & Supply Chain',
    description: 'Provisioned for warehouse stock levels and transfers (workspace UI coming soon).',
    icon: Package,
    accentColor: '#0f766e',
    route: ROUTES.DASHBOARD,
    submodules: ['Warehouses', 'Stock Levels', 'Stock Transfers', 'Stock Adjustments'],
    availabilityStatus: 'preview',
    availabilityLabel: 'Preview / Coming Soon',
  },
  {
    id: 'hr',
    name: 'Human Resources',
    category: 'Human Resources',
    description: 'Employee directory, departments, attendance tracking, leave approvals, and expenses.',
    icon: UserCheck,
    accentColor: '#7c3aed',
    route: ROUTES.HR,
    submodules: ['Employees', 'Departments', 'Attendance', 'Leave Management', 'Expenses'],
    availabilityStatus: 'live',
  },
  {
    id: 'platform-orgs',
    name: 'Organization Management',
    category: 'Platform & Administration',
    description: 'Multi-tenant workspaces, company profiles, currency, and timezone configuration.',
    icon: Building2,
    accentColor: '#475569',
    route: ROUTES.PLATFORM_ORGANIZATIONS,
    submodules: ['Organizations', 'Workspace Switcher'],
    availabilityStatus: 'live',
  },
  {
    id: 'platform-members',
    name: 'User Management',
    category: 'Platform & Administration',
    description: 'Invite team members, manage organization memberships, and assign access.',
    icon: Users,
    accentColor: '#475569',
    route: ROUTES.PLATFORM_MEMBERS,
    submodules: ['Members Directory', 'Role Assignment'],
    availabilityStatus: 'live',
  },
  {
    id: 'platform-roles',
    name: 'Roles & Permissions',
    category: 'Platform & Administration',
    description: 'Granular role-based access control across every ERP module and action.',
    icon: Shield,
    accentColor: '#475569',
    route: ROUTES.PLATFORM_ROLES,
    submodules: ['System Roles', 'Custom Roles', 'Permission Matrix'],
    availabilityStatus: 'live',
  },
  {
    id: 'platform-settings',
    name: 'Settings & Audit',
    category: 'Platform & Administration',
    description: 'Platform settings, notifications, activity feeds, and compliance audit logs.',
    icon: Settings,
    accentColor: '#475569',
    route: ROUTES.PLATFORM_SETTINGS,
    submodules: ['Settings', 'Notifications', 'Audit Logs', 'Activities'],
    availabilityStatus: 'live',
  },
];

export const getCatalogItemById = (id: OnboardingModuleId): ErpModuleCatalogItem | undefined =>
  ERP_MODULE_CATALOG.find((item) => item.id === id);

export const PRODUCT_MODULE_PAIR_MAP: Partial<Record<OnboardingModuleId, EntitlementPairDto>> = {
  website: { productKey: 'WEBSITE', moduleKey: 'website' },
  ecommerce: { productKey: 'E-COMMERCE', moduleKey: 'ecommerce' },
  crm: { productKey: 'ERP', moduleKey: 'crm' },
  sales: { productKey: 'ERP', moduleKey: 'sales' },
  purchase: { productKey: 'ERP', moduleKey: 'purchase' },
  inventory: { productKey: 'ERP', moduleKey: 'inventory' },
  hr: { productKey: 'ERP', moduleKey: 'hr' },
};

export const CORE_PLATFORM_MODULE_IDS: readonly OnboardingModuleId[] = [
  'platform-orgs',
  'platform-members',
  'platform-roles',
  'platform-settings',
];

export const SELECTABLE_PRODUCT_MODULES: ErpModuleCatalogItem[] = ERP_MODULE_CATALOG.filter(
  (item) => Boolean(PRODUCT_MODULE_PAIR_MAP[item.id])
);

export const DEFAULT_PRODUCT_MODULE_IDS: OnboardingModuleId[] = SELECTABLE_PRODUCT_MODULES.map(
  (m) => m.id
);

export function hasAtLeastOneProductModule(selectedIds: OnboardingModuleId[]): boolean {
  return selectedIds.some((id) => Boolean(PRODUCT_MODULE_PAIR_MAP[id]));
}

export function toBackendEntitlementPairs(selectedIds: OnboardingModuleId[]): EntitlementPairDto[] {
  const seen = new Set<string>();
  const pairs: EntitlementPairDto[] = [];
  for (const id of selectedIds) {
    const pair = PRODUCT_MODULE_PAIR_MAP[id];
    if (!pair) continue;
    const key = `${pair.productKey}:${pair.moduleKey}`;
    if (!seen.has(key)) {
      seen.add(key);
      pairs.push(pair);
    }
  }
  return pairs;
}

export function fromBackendEntitlementPairs(
  modules: Array<{ productKey: string; moduleKey: string; isEnabled?: boolean }>
): OnboardingModuleId[] {
  const enabledKeys = new Set(
    modules
      .filter((m) => m.isEnabled !== false)
      .map((m) => `${m.productKey}:${m.moduleKey}`)
  );

  return SELECTABLE_PRODUCT_MODULES.filter((item) => {
    const pair = PRODUCT_MODULE_PAIR_MAP[item.id];
    return pair ? enabledKeys.has(`${pair.productKey}:${pair.moduleKey}`) : false;
  }).map((item) => item.id);
}

const COUNTRY_ORG_DEFAULTS: Record<string, { currency: string; timezone: string }> = {
  'United States': { currency: 'USD', timezone: 'America/New_York' },
  India: { currency: 'INR', timezone: 'Asia/Kolkata' },
  'United Kingdom': { currency: 'GBP', timezone: 'Europe/London' },
  Canada: { currency: 'CAD', timezone: 'America/Toronto' },
  Australia: { currency: 'AUD', timezone: 'Australia/Sydney' },
  Germany: { currency: 'EUR', timezone: 'Europe/Berlin' },
  Singapore: { currency: 'SGD', timezone: 'Asia/Singapore' },
  'United Arab Emirates': { currency: 'AED', timezone: 'Asia/Dubai' },
  Other: { currency: 'USD', timezone: 'UTC' },
};

export function resolveCountryOrgDefaults(country: string): {
  currency: string;
  timezone: string;
} {
  return COUNTRY_ORG_DEFAULTS[country] ?? { currency: 'USD', timezone: 'UTC' };
}
