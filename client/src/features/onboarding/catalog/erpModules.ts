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
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import type { OnboardingCategory, OnboardingModuleId } from '../types/onboarding.types';

export interface ErpModuleCatalogItem {
  id: OnboardingModuleId;
  name: string;
  category: OnboardingCategory;
  description: string;
  icon: LucideIcon;
  accentColor: string;
  route: string;
  submodules: string[];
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
  },
  {
    id: 'ecommerce',
    name: 'E-Commerce',
    category: 'Web & E-Commerce',
    description: 'Online storefront, product catalog, shopping cart, and online checkout.',
    icon: ShoppingCart,
    accentColor: '#0284c7',
    route: ROUTES.WORKSPACE,
    submodules: ['Online Storefront', 'Product Catalog', 'Cart & Checkout'],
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
  },
];

export const getCatalogItemById = (id: OnboardingModuleId): ErpModuleCatalogItem | undefined =>
  ERP_MODULE_CATALOG.find((item) => item.id === id);
