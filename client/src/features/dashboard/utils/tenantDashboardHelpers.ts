import { ROUTES } from '../../../constants/routes';
import type { OnboardingModuleId } from '../../onboarding/types/onboarding.types';
import type { MemberWorkspaceEntitlementsDto } from '../../platform/types/platform.types';
import { isValidTenantOrgId } from '../../platform/utils/tenantSubscriptionHelpers';

export const tenantDashboardKeys = {
  all: ['dashboard'] as const,
  summary: (organizationId?: string | null) =>
    ['dashboard', 'summary', organizationId || 'none'] as const,
};

export interface DashboardDataGates {
  validOrgId: string;
  canFetchSummary: boolean;
  canFetchCrmDashboard: boolean;
  canFetchActivities: boolean;
  canFetchNotifications: boolean;
  canFetchOwnerSubscription: boolean;
}

const ASCII_THREE_LETTER_CURRENCY = /^[A-Z]{3}$/;

export function formatDashboardCurrency(
  amount: number | null | undefined,
  currency?: string | null
): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }

  const normalized = (currency || '').trim().toUpperCase();
  if (!normalized || normalized === 'UNKNOWN' || !ASCII_THREE_LETTER_CURRENCY.test(normalized)) {
    const num = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return normalized === 'UNKNOWN' ? `${num} (UNKNOWN)` : num;
  }

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: normalized,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    const num = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return `${num} ${normalized}`;
  }
}

export interface CurrencySummaryDisplay<TBucket> {
  primaryValue: string;
  isMixed: boolean;
  isEmpty: boolean;
  buckets: TBucket[];
}

export function resolveCurrencyAggregateDisplay<TBucket extends { currency: string }>(params: {
  hasMixedCurrencies: boolean;
  scalarAmount: number | null;
  buckets: TBucket[];
  emptyLabel?: string;
}): CurrencySummaryDisplay<TBucket> {
  const { hasMixedCurrencies, scalarAmount, buckets, emptyLabel = '0.00' } = params;

  if (!buckets || buckets.length === 0) {
    return {
      primaryValue: emptyLabel,
      isMixed: false,
      isEmpty: true,
      buckets: [],
    };
  }

  if (hasMixedCurrencies || buckets.length > 1 || scalarAmount === null) {
    return {
      primaryValue: 'Mixed currencies',
      isMixed: true,
      isEmpty: false,
      buckets,
    };
  }

  return {
    primaryValue: formatDashboardCurrency(scalarAmount, buckets[0].currency),
    isMixed: false,
    isEmpty: false,
    buckets,
  };
}

export function resolveDashboardDataGates(params: {
  token: string | null;
  organizationId: string | null | undefined;
  isPlatformOwner: boolean;
  entitlements?: MemberWorkspaceEntitlementsDto | null;
  isEntitlementsError?: boolean;
  isPermissionsLoading: boolean;
  isOwner: boolean;
  hasPermission: (permissionKey: string) => boolean;
}): DashboardDataGates {
  const {
    token,
    organizationId,
    isPlatformOwner,
    entitlements,
    isEntitlementsError = false,
    isPermissionsLoading,
    isOwner,
    hasPermission,
  } = params;

  const validOrgId = isValidTenantOrgId(organizationId) ? organizationId.trim() : '';
  const hasContext = Boolean(token && validOrgId && !isPlatformOwner);

  if (!hasContext || isEntitlementsError) {
    return {
      validOrgId,
      canFetchSummary: false,
      canFetchCrmDashboard: false,
      canFetchActivities: false,
      canFetchNotifications: false,
      canFetchOwnerSubscription: false,
    };
  }

  const canCheckPerm = !isPermissionsLoading;
  const workspaceAccessible = Boolean(entitlements?.workspaceAccessible);
  const crmModule = entitlements?.modules.find(
    (m) => m.productKey === 'ERP' && m.moduleKey === 'crm'
  );
  const canAccessCrmModule = Boolean(workspaceAccessible && crmModule?.isAccessible);

  return {
    validOrgId,
    canFetchSummary: true,
    canFetchCrmDashboard: Boolean(
      canAccessCrmModule && canCheckPerm && (isOwner || hasPermission('crm.dashboard.view'))
    ),
    canFetchActivities: Boolean(
      canCheckPerm && (isOwner || hasPermission('platform.activity.view'))
    ),
    canFetchNotifications: Boolean(
      canCheckPerm && (isOwner || hasPermission('platform.notification.view'))
    ),
    canFetchOwnerSubscription: Boolean(canCheckPerm && isOwner),
  };
}

export type DashboardCardStatus =
  | 'operational'
  | 'workspace_restricted'
  | 'module_disabled'
  | 'permission_denied'
  | 'preview';

export interface ResolvedModuleCard {
  id: OnboardingModuleId;
  productKey: string;
  moduleKey: string;
  name: string;
  description: string;
  category: string;
  status: DashboardCardStatus;
  navigable: boolean;
  targetPath: string | null;
  statusLabel: string;
  isEnabledInPlan: boolean;
}

const MODULE_PERMISSION_ROUTES: Record<
  'crm' | 'sales' | 'purchase' | 'hr',
  Array<{ permission: string; path: string }>
> = {
  crm: [
    { permission: 'crm.dashboard.view', path: ROUTES.CRM },
    { permission: 'crm.leads.view', path: ROUTES.CRM_LEADS },
    { permission: 'crm.opportunities.view', path: ROUTES.CRM_OPPORTUNITIES },
    { permission: 'crm.contacts.view', path: ROUTES.CRM_CONTACTS },
    { permission: 'crm.activities.view', path: ROUTES.CRM_ACTIVITIES },
    { permission: 'crm.followups.view', path: ROUTES.CRM_FOLLOWUPS },
  ],
  sales: [
    { permission: 'sales.customer.view', path: ROUTES.SALES },
    { permission: 'sales.order.view', path: ROUTES.SALES_ORDERS },
    { permission: 'sales.invoice.view', path: ROUTES.SALES_INVOICES },
    { permission: 'sales.payment.view', path: ROUTES.SALES_PAYMENTS },
  ],
  purchase: [
    { permission: 'purchase.supplier.view', path: ROUTES.PURCHASE },
    { permission: 'purchase.request.view', path: ROUTES.PURCHASE_REQUESTS },
    { permission: 'purchase.order.view', path: ROUTES.PURCHASE_ORDERS },
    { permission: 'purchase.receipt.view', path: ROUTES.PURCHASE_RECEIPTS },
    { permission: 'purchase.bill.view', path: ROUTES.PURCHASE_BILLS },
  ],
  hr: [
    { permission: 'hr.employee.view', path: ROUTES.HR },
    { permission: 'hr.department.view', path: ROUTES.HR_DEPARTMENTS },
    { permission: 'hr.attendance.view', path: ROUTES.HR_ATTENDANCE },
    { permission: 'hr.leave.view', path: ROUTES.HR_LEAVE },
    { permission: 'hr.expense.view', path: ROUTES.HR_EXPENSES },
  ],
};

interface ModuleCatalogMeta {
  id: OnboardingModuleId;
  productKey: string;
  moduleKey: string;
  name: string;
  description: string;
  category: string;
  isPreview?: boolean;
  previewLabel?: string;
}

const DASHBOARD_MODULE_CATALOG: ModuleCatalogMeta[] = [
  {
    id: 'crm',
    productKey: 'ERP',
    moduleKey: 'crm',
    name: 'CRM',
    description: 'Leads, opportunities, contacts, activities, and follow-up pipeline.',
    category: 'Sales & CRM',
  },
  {
    id: 'sales',
    productKey: 'ERP',
    moduleKey: 'sales',
    name: 'Sales',
    description: 'Customers, quotations, sales orders, invoices, and payments.',
    category: 'Sales & CRM',
  },
  {
    id: 'purchase',
    productKey: 'ERP',
    moduleKey: 'purchase',
    name: 'Purchase',
    description: 'Suppliers, purchase requests, orders, goods receipts, and bills.',
    category: 'Purchase & Supply Chain',
  },
  {
    id: 'hr',
    productKey: 'ERP',
    moduleKey: 'hr',
    name: 'Human Resources',
    description: 'Employee directory, departments, attendance, leave approvals, and expenses.',
    category: 'Human Resources',
  },
  {
    id: 'inventory',
    productKey: 'ERP',
    moduleKey: 'inventory',
    name: 'Inventory',
    description: 'Warehouse stock levels and transfers (workspace UI coming soon).',
    category: 'Purchase & Supply Chain',
    isPreview: true,
    previewLabel: 'Preview / Coming Soon',
  },
  {
    id: 'ecommerce',
    productKey: 'E-COMMERCE',
    moduleKey: 'ecommerce',
    name: 'E-Commerce',
    description: 'Online storefront, catalog, and checkout (workspace UI coming soon).',
    category: 'Web & E-Commerce',
    isPreview: true,
    previewLabel: 'Preview / API Pending',
  },
  {
    id: 'website',
    productKey: 'WEBSITE',
    moduleKey: 'website',
    name: 'Website',
    description: 'Public marketing website and landing experience.',
    category: 'Web & E-Commerce',
    isPreview: true,
    previewLabel: 'Preview / Public Site',
  },
];

export function resolveDashboardModuleCards(params: {
  entitlements?: MemberWorkspaceEntitlementsDto | null;
  isPermissionsLoading: boolean;
  isOwner: boolean;
  hasPermission: (permissionKey: string) => boolean;
}): ResolvedModuleCard[] {
  const { entitlements, isPermissionsLoading, isOwner, hasPermission } = params;
  if (!entitlements) return [];

  return DASHBOARD_MODULE_CATALOG.map((meta) => {
    const matched = entitlements.modules.find(
      (m) => m.productKey === meta.productKey && m.moduleKey === meta.moduleKey
    );
    const isEnabledInPlan = Boolean(matched?.isEnabled);
    const isAccessible = Boolean(entitlements.workspaceAccessible && matched?.isAccessible);

    if (meta.isPreview) {
      return {
        id: meta.id,
        productKey: meta.productKey,
        moduleKey: meta.moduleKey,
        name: meta.name,
        description: meta.description,
        category: meta.category,
        status: !entitlements.workspaceAccessible
          ? 'workspace_restricted'
          : !isAccessible && entitlements.enforcementEnabled
            ? 'module_disabled'
            : 'preview',
        // Only link Website to '/', keep inventory/ecommerce strictly non-navigable (no dead routes)
        navigable: meta.id === 'website' && isAccessible,
        targetPath: meta.id === 'website' && isAccessible ? ROUTES.HOME : null,
        statusLabel: !isEnabledInPlan && entitlements.enforcementEnabled
          ? 'Not in plan'
          : meta.previewLabel || 'Preview',
        isEnabledInPlan,
      };
    }

    if (!entitlements.workspaceAccessible) {
      return {
        id: meta.id,
        productKey: meta.productKey,
        moduleKey: meta.moduleKey,
        name: meta.name,
        description: meta.description,
        category: meta.category,
        status: 'workspace_restricted',
        navigable: false,
        targetPath: null,
        statusLabel: 'Subscription restricted',
        isEnabledInPlan,
      };
    }

    if (!isAccessible) {
      return {
        id: meta.id,
        productKey: meta.productKey,
        moduleKey: meta.moduleKey,
        name: meta.name,
        description: meta.description,
        category: meta.category,
        status: 'module_disabled',
        navigable: false,
        targetPath: null,
        statusLabel: 'Not enabled in plan',
        isEnabledInPlan,
      };
    }

    if (isPermissionsLoading) {
      return {
        id: meta.id,
        productKey: meta.productKey,
        moduleKey: meta.moduleKey,
        name: meta.name,
        description: meta.description,
        category: meta.category,
        status: 'permission_denied',
        navigable: false,
        targetPath: null,
        statusLabel: 'Checking permissions...',
        isEnabledInPlan,
      };
    }

    const candidates =
      MODULE_PERMISSION_ROUTES[meta.moduleKey as 'crm' | 'sales' | 'purchase' | 'hr'] || [];
    const permittedRoute = isOwner
      ? candidates[0]?.path || null
      : candidates.find((candidate) => hasPermission(candidate.permission))?.path || null;

    if (!permittedRoute) {
      return {
        id: meta.id,
        productKey: meta.productKey,
        moduleKey: meta.moduleKey,
        name: meta.name,
        description: meta.description,
        category: meta.category,
        status: 'permission_denied',
        navigable: false,
        targetPath: null,
        statusLabel: 'No role access',
        isEnabledInPlan,
      };
    }

    return {
      id: meta.id,
      productKey: meta.productKey,
      moduleKey: meta.moduleKey,
      name: meta.name,
      description: meta.description,
      category: meta.category,
      status: 'operational',
      navigable: true,
      targetPath: permittedRoute,
      statusLabel: isEnabledInPlan ? 'Active' : 'Legacy Access',
      isEnabledInPlan,
    };
  });
}

export interface WorkspaceRestrictionNotice {
  variant: 'error' | 'warning';
  title: string;
  message: string;
  recoveryPath: string | null;
  recoveryLabel: string | null;
}

export function resolveWorkspaceRestrictionNotice(params: {
  workspaceAccessible: boolean;
  effectiveStatus: string;
  isOwner: boolean;
}): WorkspaceRestrictionNotice | null {
  const { workspaceAccessible, effectiveStatus, isOwner } = params;
  if (workspaceAccessible) return null;

  const statusText = effectiveStatus.toLowerCase();
  return {
    variant: effectiveStatus === 'CANCELLED' || effectiveStatus === 'SUSPENDED' ? 'error' : 'warning',
    title: `Workspace Access Restricted (${effectiveStatus})`,
    message: isOwner
      ? `Your organization subscription is currently ${statusText}. Operational modules are locked until billing or plan status is resolved.`
      : `Your organization subscription is currently ${statusText}. Please contact your Organization Owner to restore workspace access.`,
    recoveryPath: isOwner ? ROUTES.PLATFORM_SUBSCRIPTION : null,
    recoveryLabel: isOwner ? 'Manage Subscription & Billing' : null,
  };
}

export function resolveGlobalSearchTarget(params: {
  query: string;
  isPlatformOwner: boolean;
  workspaceAccessible: boolean;
  isModuleAccessible: (productKey: string, moduleKey: string) => boolean;
  isPermissionsLoading: boolean;
  isOwner: boolean;
  hasPermission: (permissionKey: string) => boolean;
}): string | null {
  const {
    query,
    isPlatformOwner,
    workspaceAccessible,
    isModuleAccessible,
    isPermissionsLoading,
    isOwner,
    hasPermission,
  } = params;

  const q = query.trim().toLowerCase();
  if (!q) return null;

  if (isPlatformOwner) {
    if (q.includes('plan')) return ROUTES.PLATFORM_ADMIN_PLANS;
    if (q.includes('audit') || q.includes('log')) return ROUTES.PLATFORM_ADMIN_AUDIT_LOGS;
    return ROUTES.PLATFORM_ADMIN_ORGANIZATIONS;
  }

  if (isPermissionsLoading || !workspaceAccessible) {
    return null;
  }

  const canPerm = (perm: string) => isOwner || hasPermission(perm);

  const candidates: Array<{
    keywords: string[];
    moduleCheck: () => boolean;
    permission: string;
    path: string;
  }> = [
    {
      keywords: ['lead', 'crm', 'prospect'],
      moduleCheck: () => isModuleAccessible('ERP', 'crm'),
      permission: 'crm.leads.view',
      path: ROUTES.CRM_LEADS,
    },
    {
      keywords: ['opportun', 'deal', 'pipeline'],
      moduleCheck: () => isModuleAccessible('ERP', 'crm'),
      permission: 'crm.opportunities.view',
      path: ROUTES.CRM_OPPORTUNITIES,
    },
    {
      keywords: ['contact'],
      moduleCheck: () => isModuleAccessible('ERP', 'crm'),
      permission: 'crm.contacts.view',
      path: ROUTES.CRM_CONTACTS,
    },
    {
      keywords: ['invoice', 'bill', 'receivable'],
      moduleCheck: () => isModuleAccessible('ERP', 'sales'),
      permission: 'sales.invoice.view',
      path: ROUTES.SALES_INVOICES,
    },
    {
      keywords: ['customer', 'client'],
      moduleCheck: () => isModuleAccessible('ERP', 'sales'),
      permission: 'sales.customer.view',
      path: ROUTES.SALES_CUSTOMERS,
    },
    {
      keywords: ['order', 'sale'],
      moduleCheck: () => isModuleAccessible('ERP', 'sales'),
      permission: 'sales.order.view',
      path: ROUTES.SALES_ORDERS,
    },
    {
      keywords: ['supplier', 'vendor'],
      moduleCheck: () => isModuleAccessible('ERP', 'purchase'),
      permission: 'purchase.supplier.view',
      path: ROUTES.PURCHASE_SUPPLIERS,
    },
    {
      keywords: ['purchase', 'po', 'request'],
      moduleCheck: () => isModuleAccessible('ERP', 'purchase'),
      permission: 'purchase.order.view',
      path: ROUTES.PURCHASE_ORDERS,
    },
    {
      keywords: ['employee', 'staff', 'hr'],
      moduleCheck: () => isModuleAccessible('ERP', 'hr'),
      permission: 'hr.employee.view',
      path: ROUTES.HR_EMPLOYEES,
    },
    {
      keywords: ['leave', 'vacation'],
      moduleCheck: () => isModuleAccessible('ERP', 'hr'),
      permission: 'hr.leave.view',
      path: ROUTES.HR_LEAVE,
    },
    {
      keywords: ['expense'],
      moduleCheck: () => isModuleAccessible('ERP', 'hr'),
      permission: 'hr.expense.view',
      path: ROUTES.HR_EXPENSES,
    },
    {
      keywords: ['setting'],
      moduleCheck: () => true,
      permission: 'platform.settings.view',
      path: ROUTES.PLATFORM_SETTINGS,
    },
  ];

  for (const candidate of candidates) {
    if (
      candidate.keywords.some((kw) => q.includes(kw)) &&
      candidate.moduleCheck() &&
      canPerm(candidate.permission)
    ) {
      return candidate.path;
    }
  }

  // Fallback to first accessible permitted domain list view
  const fallbackRoutes = [
    { mod: ['ERP', 'crm'], perm: 'crm.leads.view', path: ROUTES.CRM_LEADS },
    { mod: ['ERP', 'sales'], perm: 'sales.order.view', path: ROUTES.SALES_ORDERS },
    { mod: ['ERP', 'sales'], perm: 'sales.invoice.view', path: ROUTES.SALES_INVOICES },
    { mod: ['ERP', 'sales'], perm: 'sales.customer.view', path: ROUTES.SALES_CUSTOMERS },
    { mod: ['ERP', 'purchase'], perm: 'purchase.order.view', path: ROUTES.PURCHASE_ORDERS },
    { mod: ['ERP', 'purchase'], perm: 'purchase.supplier.view', path: ROUTES.PURCHASE_SUPPLIERS },
    { mod: ['ERP', 'hr'], perm: 'hr.employee.view', path: ROUTES.HR_EMPLOYEES },
    { mod: null, perm: 'platform.activity.view', path: ROUTES.PLATFORM_ACTIVITIES },
    { mod: null, perm: 'platform.notification.view', path: ROUTES.PLATFORM_NOTIFICATIONS },
  ] as const;

  for (const fallback of fallbackRoutes) {
    const modOk = fallback.mod
      ? isModuleAccessible(fallback.mod[0], fallback.mod[1])
      : true;
    if (modOk && canPerm(fallback.perm)) {
      return fallback.path;
    }
  }

  return null;
}
