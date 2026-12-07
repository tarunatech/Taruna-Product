import { EffectiveSubscriptionStatus } from '../../../platform/subscriptions/subscriptionEvaluator.service';

export type DashboardModuleAvailability =
  | 'available'
  | 'workspace_restricted'
  | 'module_disabled'
  | 'permission_denied';

export type DashboardTeamAvailability =
  | 'available'
  | 'workspace_restricted'
  | 'permission_denied';

export interface SalesCurrencySummary {
  currency: string;
  amountDue: number;
  invoiceCount: number;
}

export interface PurchaseCurrencySummary {
  currency: string;
  amountDue: number;
  billCount: number;
}

export interface HrExpenseCurrencySummary {
  currency: string;
  amount: number;
  count: number;
}

export interface SalesCustomersSummary {
  totalCustomers: number;
}

export interface SalesOrdersSummary {
  totalOrders: number;
  openOrders: number;
}

export interface SalesInvoicesSummary {
  totalInvoices: number;
  unpaidInvoicesCount: number;
  hasMixedCurrencies: boolean;
  outstandingReceivables: number | null;
  outstandingReceivablesByCurrency: SalesCurrencySummary[];
}

export interface SalesSummaryMetrics {
  customers: SalesCustomersSummary | null;
  orders: SalesOrdersSummary | null;
  invoices: SalesInvoicesSummary | null;
}

export interface PurchaseSuppliersSummary {
  totalSuppliers: number;
}

export interface PurchaseRequestsSummary {
  totalRequests: number;
  pendingRequests: number;
}

export interface PurchaseOrdersSummary {
  totalOrders: number;
  openOrders: number;
}

export interface PurchaseBillsSummary {
  totalBills: number;
  unpaidBillsCount: number;
  hasMixedCurrencies: boolean;
  unpaidBillsAmount: number | null;
  unpaidBillsByCurrency: PurchaseCurrencySummary[];
}

export interface PurchaseSummaryMetrics {
  suppliers: PurchaseSuppliersSummary | null;
  requests: PurchaseRequestsSummary | null;
  orders: PurchaseOrdersSummary | null;
  bills: PurchaseBillsSummary | null;
}

export interface HrEmployeesSummary {
  activeEmployees: number;
  totalEmployees: number;
}

export interface HrLeaveSummary {
  pendingLeaveRequests: number;
}

export interface HrExpensesSummary {
  submittedExpensesCount: number;
  hasMixedCurrencies: boolean;
  submittedExpensesAmount: number | null;
  submittedExpensesByCurrency: HrExpenseCurrencySummary[];
}

export interface HrSummaryMetrics {
  employees: HrEmployeesSummary | null;
  leave: HrLeaveSummary | null;
  expenses: HrExpensesSummary | null;
}

export interface TeamSummaryMetrics {
  activeMembers: number;
}

export interface DashboardModuleSection<T> {
  availability: DashboardModuleAvailability;
  isAccessible: boolean;
  metrics: T | null;
}

export interface DashboardTeamSection {
  availability: DashboardTeamAvailability;
  metrics: TeamSummaryMetrics | null;
}

export interface TenantDashboardSummaryDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: EffectiveSubscriptionStatus;
  modules: {
    sales: DashboardModuleSection<SalesSummaryMetrics>;
    purchase: DashboardModuleSection<PurchaseSummaryMetrics>;
    hr: DashboardModuleSection<HrSummaryMetrics>;
  };
  team: DashboardTeamSection;
}
