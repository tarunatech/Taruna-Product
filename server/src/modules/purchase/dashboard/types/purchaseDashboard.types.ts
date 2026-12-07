import { EffectiveSubscriptionStatus } from '../../../../platform/subscriptions/subscriptionEvaluator.service';
import { SummarySection } from '../../../../common/utils/moduleSummaryHelpers';

export interface PurchaseSummarySuppliersMetrics {
  totalSuppliers: number;
}

export interface PurchaseSummaryRequestsMetrics {
  totalRequests: number;
  /** Counts SUBMITTED purchase requests awaiting approval/conversion. */
  submittedRequests: number;
}

export interface PurchaseSummaryOrdersMetrics {
  totalOrders: number;
  /** Excludes terminal RECEIVED and CANCELLED purchase orders (matches tenant dashboard summary). */
  openOrders: number;
  statusDistribution: Record<string, number>;
}

export interface PurchaseSummaryReceiptsMetrics {
  totalReceipts: number;
  confirmedReceipts: number;
}

export interface PurchasePayableCurrencySummary {
  currency: string;
  amountDue: number;
  billCount: number;
}

export interface PurchaseSummaryBillsMetrics {
  totalBills: number;
  /** Excludes DRAFT, PAID, and CANCELLED bills (counts RECEIVED and OVERDUE). */
  unpaidBillsCount: number;
  hasMixedOutstandingCurrencies: boolean;
  outstandingPayableAmount: number | null;
  outstandingByCurrency: PurchasePayableCurrencySummary[];
  /** Unpaid bills (RECEIVED or OVERDUE) whose status is OVERDUE or dueDate < evaluation timestamp. */
  overdueBillsCount: number;
  hasMixedOverdueCurrencies: boolean;
  overduePayableAmount: number | null;
  overdueByCurrency: PurchasePayableCurrencySummary[];
}

export interface PurchaseDashboardSummaryDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: EffectiveSubscriptionStatus;
  moduleAccessible: boolean;
  sections: {
    suppliers: SummarySection<PurchaseSummarySuppliersMetrics>;
    requests: SummarySection<PurchaseSummaryRequestsMetrics>;
    orders: SummarySection<PurchaseSummaryOrdersMetrics>;
    receipts: SummarySection<PurchaseSummaryReceiptsMetrics>;
    bills: SummarySection<PurchaseSummaryBillsMetrics>;
  };
}
