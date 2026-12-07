import { eq, sql } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  purchaseOrders,
  purchaseRequests,
  receipts,
  supplierBills,
  suppliers,
} from '../../../../database/schema';
import {
  normalizedCurrencySql,
  resolveSingleCurrencyScalar,
} from '../../../../common/utils/moduleSummaryHelpers';
import {
  PurchasePayableCurrencySummary,
  PurchaseSummaryBillsMetrics,
  PurchaseSummaryOrdersMetrics,
  PurchaseSummaryReceiptsMetrics,
  PurchaseSummaryRequestsMetrics,
  PurchaseSummarySuppliersMetrics,
} from '../types/purchaseDashboard.types';

export class PurchaseDashboardRepository {
  constructor(private database = db) {}

  async getSuppliersSummary(organizationId: string): Promise<PurchaseSummarySuppliersMetrics> {
    const [row] = await this.database
      .select({
        totalSuppliers: sql<number>`count(*)::int`,
      })
      .from(suppliers)
      .where(eq(suppliers.organizationId, organizationId));

    return {
      totalSuppliers: Number(row?.totalSuppliers || 0),
    };
  }

  async getRequestsSummary(organizationId: string): Promise<PurchaseSummaryRequestsMetrics> {
    const rows = await this.database
      .select({
        status: purchaseRequests.status,
        count: sql<number>`count(*)::int`,
      })
      .from(purchaseRequests)
      .where(eq(purchaseRequests.organizationId, organizationId))
      .groupBy(purchaseRequests.status);

    let totalRequests = 0;
    let submittedRequests = 0;

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalRequests += cnt;
      if (row.status === 'SUBMITTED') {
        submittedRequests += cnt;
      }
    }

    return {
      totalRequests,
      submittedRequests,
    };
  }

  async getOrdersSummary(organizationId: string): Promise<PurchaseSummaryOrdersMetrics> {
    const rows = await this.database
      .select({
        status: purchaseOrders.status,
        count: sql<number>`count(*)::int`,
      })
      .from(purchaseOrders)
      .where(eq(purchaseOrders.organizationId, organizationId))
      .groupBy(purchaseOrders.status);

    let totalOrders = 0;
    let openOrders = 0;
    const statusDistribution: Record<string, number> = {};

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalOrders += cnt;
      statusDistribution[row.status] = cnt;
      // Open purchase orders exclude RECEIVED and CANCELLED (matches tenant dashboard summary)
      if (row.status !== 'RECEIVED' && row.status !== 'CANCELLED') {
        openOrders += cnt;
      }
    }

    return {
      totalOrders,
      openOrders,
      statusDistribution,
    };
  }

  async getReceiptsSummary(organizationId: string): Promise<PurchaseSummaryReceiptsMetrics> {
    const rows = await this.database
      .select({
        status: receipts.status,
        count: sql<number>`count(*)::int`,
      })
      .from(receipts)
      .where(eq(receipts.organizationId, organizationId))
      .groupBy(receipts.status);

    let totalReceipts = 0;
    let confirmedReceipts = 0;

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalReceipts += cnt;
      if (row.status === 'CONFIRMED') {
        confirmedReceipts += cnt;
      }
    }

    return {
      totalReceipts,
      confirmedReceipts,
    };
  }

  async getBillsSummary(
    organizationId: string,
    now: Date = new Date()
  ): Promise<PurchaseSummaryBillsMetrics> {
    const currencyExpr = normalizedCurrencySql(supplierBills.currency);
    const nowIso = now.toISOString();

    const rows = await this.database
      .select({
        status: supplierBills.status,
        currency: currencyExpr,
        count: sql<number>`count(*)::int`,
        amountDue: sql<number>`COALESCE(SUM(GREATEST(0, COALESCE(${supplierBills.amountDue}, 0))), 0)::double precision`,
        overdueCount: sql<number>`count(*) FILTER (WHERE ${supplierBills.status} = 'OVERDUE' OR (${supplierBills.status} = 'RECEIVED' AND ${supplierBills.dueDate} IS NOT NULL AND ${supplierBills.dueDate} < ${nowIso}::timestamptz))::int`,
        overdueAmountDue: sql<number>`COALESCE(SUM(CASE WHEN ${supplierBills.status} = 'OVERDUE' OR (${supplierBills.status} = 'RECEIVED' AND ${supplierBills.dueDate} IS NOT NULL AND ${supplierBills.dueDate} < ${nowIso}::timestamptz) THEN GREATEST(0, COALESCE(${supplierBills.amountDue}, 0)) ELSE 0 END), 0)::double precision`,
      })
      .from(supplierBills)
      .where(eq(supplierBills.organizationId, organizationId))
      .groupBy(supplierBills.status, currencyExpr);

    let totalBills = 0;
    let unpaidBillsCount = 0;
    let overdueBillsCount = 0;

    const outstandingMap = new Map<string, { amountDue: number; billCount: number }>();
    const overdueMap = new Map<string, { amountDue: number; billCount: number }>();

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalBills += cnt;

      // Received supplier bills awaiting settlement exclude DRAFT, PAID, and CANCELLED
      if (row.status === 'RECEIVED' || row.status === 'OVERDUE') {
        unpaidBillsCount += cnt;
        const currency = String(row.currency || 'UNKNOWN');
        const due = Number(row.amountDue || 0);

        const outBucket = outstandingMap.get(currency) ?? { amountDue: 0, billCount: 0 };
        outBucket.amountDue += due;
        outBucket.billCount += cnt;
        outstandingMap.set(currency, outBucket);

        const odCnt = Number(row.overdueCount || 0);
        const odDue = Number(row.overdueAmountDue || 0);
        if (odCnt > 0) {
          overdueBillsCount += odCnt;
          const odBucket = overdueMap.get(currency) ?? { amountDue: 0, billCount: 0 };
          odBucket.amountDue += odDue;
          odBucket.billCount += odCnt;
          overdueMap.set(currency, odBucket);
        }
      }
    }

    const toSortedBuckets = (
      map: Map<string, { amountDue: number; billCount: number }>
    ): PurchasePayableCurrencySummary[] =>
      Array.from(map.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([currency, bucket]) => ({
          currency,
          amountDue: bucket.amountDue,
          billCount: bucket.billCount,
        }));

    const outstandingByCurrency = toSortedBuckets(outstandingMap);
    const overdueByCurrency = toSortedBuckets(overdueMap);

    const outstandingScalar = resolveSingleCurrencyScalar(
      outstandingByCurrency,
      (b) => b.amountDue
    );
    const overdueScalar = resolveSingleCurrencyScalar(overdueByCurrency, (b) => b.amountDue);

    return {
      totalBills,
      unpaidBillsCount,
      hasMixedOutstandingCurrencies: outstandingScalar.hasMixedCurrencies,
      outstandingPayableAmount: outstandingScalar.scalar,
      outstandingByCurrency,
      overdueBillsCount,
      hasMixedOverdueCurrencies: overdueScalar.hasMixedCurrencies,
      overduePayableAmount: overdueScalar.scalar,
      overdueByCurrency,
    };
  }
}
