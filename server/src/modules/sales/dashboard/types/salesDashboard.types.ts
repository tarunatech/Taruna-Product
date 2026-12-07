import {
  EffectiveSubscriptionStatus,
} from '../../../../platform/subscriptions/subscriptionEvaluator.service';
import { SummarySection } from '../../../../common/utils/moduleSummaryHelpers';

export interface SalesSummaryCustomersMetrics {
  totalCustomers: number;
}

export interface SalesSummaryQuotationsMetrics {
  totalQuotations: number;
  acceptedQuotations: number;
  statusDistribution: Record<string, number>;
}

export interface SalesSummaryOrdersMetrics {
  totalOrders: number;
  /** Excludes terminal DELIVERED and CANCELLED orders (includes DRAFT, CONFIRMED, PROCESSING, SHIPPED). */
  openOrders: number;
  statusDistribution: Record<string, number>;
}

export interface SalesInvoicedCurrencySummary {
  currency: string;
  totalAmount: number;
  invoiceCount: number;
}

export interface SalesOutstandingCurrencySummary {
  currency: string;
  amountDue: number;
  invoiceCount: number;
}

export interface SalesSummaryInvoicesMetrics {
  totalInvoices: number;
  /** Excludes DRAFT, PAID, and CANCELLED invoices (counts SENT and OVERDUE). */
  unpaidInvoicesCount: number;
  /** Excludes DRAFT and CANCELLED invoices (includes SENT, PAID, OVERDUE). */
  invoicedInvoicesCount: number;
  hasMixedInvoicedCurrencies: boolean;
  totalInvoicedAmount: number | null;
  totalInvoicedByCurrency: SalesInvoicedCurrencySummary[];
  hasMixedOutstandingCurrencies: boolean;
  outstandingAmount: number | null;
  outstandingByCurrency: SalesOutstandingCurrencySummary[];
}

export interface SalesPaymentsCurrencySummary {
  currency: string;
  amountReceived: number;
  paymentCount: number;
}

export interface SalesSummaryPaymentsMetrics {
  totalPayments: number;
  /** Counts ONLY payments with status COMPLETED (excludes FAILED, REFUNDED, VOIDED). */
  completedPaymentsCount: number;
  hasMixedCurrencies: boolean;
  paymentsReceivedAmount: number | null;
  paymentsReceivedByCurrency: SalesPaymentsCurrencySummary[];
}

export interface SalesDashboardSummaryDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: EffectiveSubscriptionStatus;
  moduleAccessible: boolean;
  sections: {
    customers: SummarySection<SalesSummaryCustomersMetrics>;
    quotations: SummarySection<SalesSummaryQuotationsMetrics>;
    orders: SummarySection<SalesSummaryOrdersMetrics>;
    invoices: SummarySection<SalesSummaryInvoicesMetrics>;
    payments: SummarySection<SalesSummaryPaymentsMetrics>;
  };
}
