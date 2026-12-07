import { eq, sql } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  customers,
  invoices,
  payments,
  quotations,
  salesOrders,
} from '../../../../database/schema';
import {
  normalizedCurrencySql,
  resolveSingleCurrencyScalar,
} from '../../../../common/utils/moduleSummaryHelpers';
import {
  SalesInvoicedCurrencySummary,
  SalesOutstandingCurrencySummary,
  SalesPaymentsCurrencySummary,
  SalesSummaryCustomersMetrics,
  SalesSummaryInvoicesMetrics,
  SalesSummaryOrdersMetrics,
  SalesSummaryPaymentsMetrics,
  SalesSummaryQuotationsMetrics,
} from '../types/salesDashboard.types';

export class SalesDashboardRepository {
  constructor(private database = db) {}

  async getCustomersSummary(organizationId: string): Promise<SalesSummaryCustomersMetrics> {
    const [row] = await this.database
      .select({
        totalCustomers: sql<number>`count(*)::int`,
      })
      .from(customers)
      .where(eq(customers.organizationId, organizationId));

    return {
      totalCustomers: Number(row?.totalCustomers || 0),
    };
  }

  async getQuotationsSummary(organizationId: string): Promise<SalesSummaryQuotationsMetrics> {
    const rows = await this.database
      .select({
        status: quotations.status,
        count: sql<number>`count(*)::int`,
      })
      .from(quotations)
      .where(eq(quotations.organizationId, organizationId))
      .groupBy(quotations.status);

    let totalQuotations = 0;
    let acceptedQuotations = 0;
    const statusDistribution: Record<string, number> = {};

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalQuotations += cnt;
      statusDistribution[row.status] = cnt;
      if (row.status === 'ACCEPTED') {
        acceptedQuotations = cnt;
      }
    }

    return {
      totalQuotations,
      acceptedQuotations,
      statusDistribution,
    };
  }

  async getOrdersSummary(organizationId: string): Promise<SalesSummaryOrdersMetrics> {
    const rows = await this.database
      .select({
        status: salesOrders.status,
        count: sql<number>`count(*)::int`,
      })
      .from(salesOrders)
      .where(eq(salesOrders.organizationId, organizationId))
      .groupBy(salesOrders.status);

    let totalOrders = 0;
    let openOrders = 0;
    const statusDistribution: Record<string, number> = {};

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalOrders += cnt;
      statusDistribution[row.status] = cnt;
      // Open orders exclude terminal DELIVERED and CANCELLED states (matches tenant dashboard summary)
      if (row.status !== 'DELIVERED' && row.status !== 'CANCELLED') {
        openOrders += cnt;
      }
    }

    return {
      totalOrders,
      openOrders,
      statusDistribution,
    };
  }

  async getInvoicesSummary(organizationId: string): Promise<SalesSummaryInvoicesMetrics> {
    const currencyExpr = normalizedCurrencySql(invoices.currency);

    const rows = await this.database
      .select({
        status: invoices.status,
        currency: currencyExpr,
        count: sql<number>`count(*)::int`,
        invoicedTotal: sql<number>`COALESCE(SUM(GREATEST(0, COALESCE(${invoices.totalAmount}, 0))), 0)::double precision`,
        outstandingDue: sql<number>`COALESCE(SUM(GREATEST(0, COALESCE(${invoices.amountDue}, 0))), 0)::double precision`,
      })
      .from(invoices)
      .where(eq(invoices.organizationId, organizationId))
      .groupBy(invoices.status, currencyExpr);

    let totalInvoices = 0;
    let unpaidInvoicesCount = 0;
    let invoicedInvoicesCount = 0;

    const invoicedBuckets = new Map<string, { totalAmount: number; invoiceCount: number }>();
    const outstandingBuckets = new Map<string, { amountDue: number; invoiceCount: number }>();

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      const currency = String(row.currency || 'UNKNOWN');
      totalInvoices += cnt;

      // Issued/settled invoices exclude DRAFT (not issued) and CANCELLED (voided)
      if (row.status === 'SENT' || row.status === 'PAID' || row.status === 'OVERDUE') {
        invoicedInvoicesCount += cnt;
        const invoicedAmount = Number(row.invoicedTotal || 0);
        const existing = invoicedBuckets.get(currency) ?? { totalAmount: 0, invoiceCount: 0 };
        existing.totalAmount += invoicedAmount;
        existing.invoiceCount += cnt;
        invoicedBuckets.set(currency, existing);
      }

      // Outstanding receivables include SENT and OVERDUE only (DRAFT, PAID, CANCELLED excluded)
      if (row.status === 'SENT' || row.status === 'OVERDUE') {
        unpaidInvoicesCount += cnt;
        const amountDue = Number(row.outstandingDue || 0);
        const existing = outstandingBuckets.get(currency) ?? { amountDue: 0, invoiceCount: 0 };
        existing.amountDue += amountDue;
        existing.invoiceCount += cnt;
        outstandingBuckets.set(currency, existing);
      }
    }

    const totalInvoicedByCurrency: SalesInvoicedCurrencySummary[] = Array.from(
      invoicedBuckets.entries()
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, bucket]) => ({
        currency,
        totalAmount: bucket.totalAmount,
        invoiceCount: bucket.invoiceCount,
      }));

    const outstandingByCurrency: SalesOutstandingCurrencySummary[] = Array.from(
      outstandingBuckets.entries()
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, bucket]) => ({
        currency,
        amountDue: bucket.amountDue,
        invoiceCount: bucket.invoiceCount,
      }));

    const invoicedScalar = resolveSingleCurrencyScalar(
      totalInvoicedByCurrency,
      (b) => b.totalAmount
    );
    const outstandingScalar = resolveSingleCurrencyScalar(
      outstandingByCurrency,
      (b) => b.amountDue
    );

    return {
      totalInvoices,
      unpaidInvoicesCount,
      invoicedInvoicesCount,
      hasMixedInvoicedCurrencies: invoicedScalar.hasMixedCurrencies,
      totalInvoicedAmount: invoicedScalar.scalar,
      totalInvoicedByCurrency,
      hasMixedOutstandingCurrencies: outstandingScalar.hasMixedCurrencies,
      outstandingAmount: outstandingScalar.scalar,
      outstandingByCurrency,
    };
  }

  async getPaymentsSummary(organizationId: string): Promise<SalesSummaryPaymentsMetrics> {
    const currencyExpr = normalizedCurrencySql(payments.currency);

    const rows = await this.database
      .select({
        status: payments.status,
        currency: currencyExpr,
        count: sql<number>`count(*)::int`,
        receivedAmount: sql<number>`COALESCE(SUM(GREATEST(0, COALESCE(${payments.amount}, 0))), 0)::double precision`,
      })
      .from(payments)
      .where(eq(payments.organizationId, organizationId))
      .groupBy(payments.status, currencyExpr);

    let totalPayments = 0;
    let completedPaymentsCount = 0;
    const currencyBuckets = new Map<string, { amountReceived: number; paymentCount: number }>();

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalPayments += cnt;

      // Collections include ONLY COMPLETED payments (FAILED, REFUNDED, VOIDED excluded)
      if (row.status === 'COMPLETED') {
        completedPaymentsCount += cnt;
        const currency = String(row.currency || 'UNKNOWN');
        const amountReceived = Number(row.receivedAmount || 0);
        const existing = currencyBuckets.get(currency) ?? { amountReceived: 0, paymentCount: 0 };
        existing.amountReceived += amountReceived;
        existing.paymentCount += cnt;
        currencyBuckets.set(currency, existing);
      }
    }

    const paymentsReceivedByCurrency: SalesPaymentsCurrencySummary[] = Array.from(
      currencyBuckets.entries()
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, bucket]) => ({
        currency,
        amountReceived: bucket.amountReceived,
        paymentCount: bucket.paymentCount,
      }));

    const { hasMixedCurrencies, scalar } = resolveSingleCurrencyScalar(
      paymentsReceivedByCurrency,
      (b) => b.amountReceived
    );

    return {
      totalPayments,
      completedPaymentsCount,
      hasMixedCurrencies,
      paymentsReceivedAmount: scalar,
      paymentsReceivedByCurrency,
    };
  }
}
