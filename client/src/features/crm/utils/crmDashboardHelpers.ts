import type { CrmDashboardPeriod } from '../types/crm.types';

export interface CrmReportingPeriodOption {
  value: CrmDashboardPeriod;
  label: string;
}

export const DEFAULT_CRM_REPORTING_PERIOD: CrmDashboardPeriod = 'month';

export const CRM_REPORTING_PERIOD_OPTIONS: readonly CrmReportingPeriodOption[] = [
  { value: 'month', label: 'This month' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'quarter', label: 'This quarter' },
  { value: 'all', label: 'All time' },
] as const;

const PERIOD_LABEL_MAP: Record<CrmDashboardPeriod, string> = {
  month: 'This month',
  '30d': 'Last 30 days',
  quarter: 'This quarter',
  all: 'All time',
};

export function getCrmPeriodLabel(period: CrmDashboardPeriod = 'all'): string {
  return PERIOD_LABEL_MAP[period] ?? PERIOD_LABEL_MAP.all;
}

export const crmDashboardKeys = {
  root: (orgId: string | null | undefined) => ['crm', 'dashboard', orgId] as const,
  metrics: (orgId: string | null | undefined, period: CrmDashboardPeriod = 'all') =>
    ['crm', 'dashboard', orgId, period] as const,
};

export interface CrmDashboardPermissionInput {
  canViewOpportunities: boolean;
  canViewFollowups: boolean;
}

export interface CrmDashboardDataGates {
  enableOpportunitiesList: boolean;
  enableFollowupsList: boolean;
  enableLeadsList: false;
}

export function resolveCrmDashboardDataGates(
  perms: CrmDashboardPermissionInput
): CrmDashboardDataGates {
  return {
    enableOpportunitiesList: Boolean(perms.canViewOpportunities),
    enableFollowupsList: Boolean(perms.canViewFollowups),
    enableLeadsList: false,
  };
}

export function formatCrmCurrency(
  val: number | null | undefined,
  currency?: string | null
): string {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return '—';
  }
  const formattedNum = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(val);
  const normalized = typeof currency === 'string' ? currency.trim().toUpperCase() : '';
  if (!normalized || normalized === 'UNKNOWN') {
    return normalized === 'UNKNOWN' ? `${formattedNum} UNKNOWN` : formattedNum;
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: normalized,
      maximumFractionDigits: 0,
    }).format(val);
  } catch {
    return `${normalized} ${formattedNum}`;
  }
}

export function formatCrmOpportunityCloseDate(expectedCloseDate?: string | null): string {
  if (!expectedCloseDate) {
    return '—';
  }
  const parsed = new Date(expectedCloseDate);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return parsed.toLocaleDateString();
}
