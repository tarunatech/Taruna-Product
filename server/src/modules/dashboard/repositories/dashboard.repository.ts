import { and, eq, sql, AnyColumn } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  customers,
  employees,
  hrExpenses,
  invoices,
  leaveRequests,
  organizationMemberships,
  purchaseOrders,
  purchaseRequests,
  salesOrders,
  supplierBills,
  suppliers,
} from '../../../database/schema';
import {
  HrEmployeesSummary,
  HrExpenseCurrencySummary,
  HrExpensesSummary,
  HrLeaveSummary,
  PurchaseBillsSummary,
  PurchaseCurrencySummary,
  PurchaseOrdersSummary,
  PurchaseRequestsSummary,
  PurchaseSuppliersSummary,
  SalesCurrencySummary,
  SalesCustomersSummary,
  SalesInvoicesSummary,
  SalesOrdersSummary,
  TeamSummaryMetrics,
} from '../types/dashboard.types';

const ASCII_CURRENCY_REGEX_LITERAL = sql.raw(
  `'^[ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz]{3}$'`
);

function normalizedCurrencySql(currencyColumn: AnyColumn) {
  return sql<string>`
    CASE
      WHEN ${currencyColumn} IS NULL
        OR TRIM(${currencyColumn}) = ''
        OR TRIM(${currencyColumn}) !~ ${ASCII_CURRENCY_REGEX_LITERAL}
        THEN 'UNKNOWN'
      ELSE UPPER(TRIM(${currencyColumn}))
    END
  `;
}

function resolveSingleCurrencyScalar<T>(
  buckets: T[],
  pickAmount: (bucket: T) => number
): { hasMixedCurrencies: boolean; scalar: number | null } {
  if (buckets.length === 0) {
    return { hasMixedCurrencies: false, scalar: 0 };
  }
  if (buckets.length === 1) {
    return { hasMixedCurrencies: false, scalar: pickAmount(buckets[0]) };
  }
  return { hasMixedCurrencies: true, scalar: null };
}

export class DashboardRepository {
  constructor(private database = db) {}

  async getSalesCustomersSummary(organizationId: string): Promise<SalesCustomersSummary> {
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

  async getSalesOrdersSummary(organizationId: string): Promise<SalesOrdersSummary> {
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

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalOrders += cnt;
      if (row.status !== 'DELIVERED' && row.status !== 'CANCELLED') {
        openOrders += cnt;
      }
    }

    return { totalOrders, openOrders };
  }

  async getSalesInvoicesSummary(organizationId: string): Promise<SalesInvoicesSummary> {
    const currencyExpr = normalizedCurrencySql(invoices.currency);

    const rows = await this.database
      .select({
        status: invoices.status,
        currency: currencyExpr,
        count: sql<number>`count(*)::int`,
        outstandingDue: sql<number>`COALESCE(SUM(GREATEST(0, COALESCE(${invoices.amountDue}, 0))), 0)::double precision`,
      })
      .from(invoices)
      .where(eq(invoices.organizationId, organizationId))
      .groupBy(invoices.status, currencyExpr);

    let totalInvoices = 0;
    let unpaidInvoicesCount = 0;
    const currencyBuckets = new Map<string, { amountDue: number; invoiceCount: number }>();

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalInvoices += cnt;

      // Issued receivable statuses awaiting settlement (DRAFT and terminal PAID/CANCELLED excluded)
      if (row.status === 'SENT' || row.status === 'OVERDUE') {
        unpaidInvoicesCount += cnt;
        const currency = String(row.currency || 'UNKNOWN');
        const amountDue = Number(row.outstandingDue || 0);
        const existing = currencyBuckets.get(currency) ?? { amountDue: 0, invoiceCount: 0 };
        existing.amountDue += amountDue;
        existing.invoiceCount += cnt;
        currencyBuckets.set(currency, existing);
      }
    }

    const outstandingReceivablesByCurrency: SalesCurrencySummary[] = Array.from(
      currencyBuckets.entries()
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, bucket]) => ({
        currency,
        amountDue: bucket.amountDue,
        invoiceCount: bucket.invoiceCount,
      }));

    const { hasMixedCurrencies, scalar } = resolveSingleCurrencyScalar(
      outstandingReceivablesByCurrency,
      (b) => b.amountDue
    );

    return {
      totalInvoices,
      unpaidInvoicesCount,
      hasMixedCurrencies,
      outstandingReceivables: scalar,
      outstandingReceivablesByCurrency,
    };
  }

  async getPurchaseSuppliersSummary(organizationId: string): Promise<PurchaseSuppliersSummary> {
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

  async getPurchaseRequestsSummary(organizationId: string): Promise<PurchaseRequestsSummary> {
    const rows = await this.database
      .select({
        status: purchaseRequests.status,
        count: sql<number>`count(*)::int`,
      })
      .from(purchaseRequests)
      .where(eq(purchaseRequests.organizationId, organizationId))
      .groupBy(purchaseRequests.status);

    let totalRequests = 0;
    let pendingRequests = 0;

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalRequests += cnt;
      if (row.status === 'SUBMITTED') {
        pendingRequests += cnt;
      }
    }

    return { totalRequests, pendingRequests };
  }

  async getPurchaseOrdersSummary(organizationId: string): Promise<PurchaseOrdersSummary> {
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

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalOrders += cnt;
      if (row.status !== 'RECEIVED' && row.status !== 'CANCELLED') {
        openOrders += cnt;
      }
    }

    return { totalOrders, openOrders };
  }

  async getPurchaseBillsSummary(organizationId: string): Promise<PurchaseBillsSummary> {
    const currencyExpr = normalizedCurrencySql(supplierBills.currency);

    const rows = await this.database
      .select({
        status: supplierBills.status,
        currency: currencyExpr,
        count: sql<number>`count(*)::int`,
        unpaidDue: sql<number>`COALESCE(SUM(GREATEST(0, COALESCE(${supplierBills.amountDue}, 0))), 0)::double precision`,
      })
      .from(supplierBills)
      .where(eq(supplierBills.organizationId, organizationId))
      .groupBy(supplierBills.status, currencyExpr);

    let totalBills = 0;
    let unpaidBillsCount = 0;
    const currencyBuckets = new Map<string, { amountDue: number; billCount: number }>();

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalBills += cnt;

      // Received supplier bills awaiting settlement (DRAFT and terminal PAID/CANCELLED excluded)
      if (row.status === 'RECEIVED' || row.status === 'OVERDUE') {
        unpaidBillsCount += cnt;
        const currency = String(row.currency || 'UNKNOWN');
        const amountDue = Number(row.unpaidDue || 0);
        const existing = currencyBuckets.get(currency) ?? { amountDue: 0, billCount: 0 };
        existing.amountDue += amountDue;
        existing.billCount += cnt;
        currencyBuckets.set(currency, existing);
      }
    }

    const unpaidBillsByCurrency: PurchaseCurrencySummary[] = Array.from(currencyBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, bucket]) => ({
        currency,
        amountDue: bucket.amountDue,
        billCount: bucket.billCount,
      }));

    const { hasMixedCurrencies, scalar } = resolveSingleCurrencyScalar(
      unpaidBillsByCurrency,
      (b) => b.amountDue
    );

    return {
      totalBills,
      unpaidBillsCount,
      hasMixedCurrencies,
      unpaidBillsAmount: scalar,
      unpaidBillsByCurrency,
    };
  }

  async getHrEmployeesSummary(organizationId: string): Promise<HrEmployeesSummary> {
    const rows = await this.database
      .select({
        status: employees.status,
        count: sql<number>`count(*)::int`,
      })
      .from(employees)
      .where(eq(employees.organizationId, organizationId))
      .groupBy(employees.status);

    let totalEmployees = 0;
    let activeEmployees = 0;

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalEmployees += cnt;
      if (row.status === 'ACTIVE') {
        activeEmployees += cnt;
      }
    }

    return { activeEmployees, totalEmployees };
  }

  async getHrLeaveSummary(organizationId: string): Promise<HrLeaveSummary> {
    const [row] = await this.database
      .select({
        pendingLeaveRequests: sql<number>`count(*)::int`,
      })
      .from(leaveRequests)
      .where(
        and(
          eq(leaveRequests.organizationId, organizationId),
          eq(leaveRequests.status, 'PENDING')
        )
      );

    return {
      pendingLeaveRequests: Number(row?.pendingLeaveRequests || 0),
    };
  }

  async getHrExpensesSummary(organizationId: string): Promise<HrExpensesSummary> {
    const currencyExpr = normalizedCurrencySql(hrExpenses.currency);

    const rows = await this.database
      .select({
        currency: currencyExpr,
        count: sql<number>`count(*)::int`,
        totalAmount: sql<number>`COALESCE(SUM(COALESCE(${hrExpenses.amount}, 0)), 0)::double precision`,
      })
      .from(hrExpenses)
      .where(
        and(
          eq(hrExpenses.organizationId, organizationId),
          eq(hrExpenses.status, 'SUBMITTED')
        )
      )
      .groupBy(currencyExpr);

    let submittedExpensesCount = 0;
    const submittedExpensesByCurrency: HrExpenseCurrencySummary[] = rows
      .map((row) => {
        const cnt = Number(row.count || 0);
        submittedExpensesCount += cnt;
        return {
          currency: String(row.currency || 'UNKNOWN'),
          amount: Number(row.totalAmount || 0),
          count: cnt,
        };
      })
      .sort((a, b) => a.currency.localeCompare(b.currency));

    const { hasMixedCurrencies, scalar } = resolveSingleCurrencyScalar(
      submittedExpensesByCurrency,
      (b) => b.amount
    );

    return {
      submittedExpensesCount,
      hasMixedCurrencies,
      submittedExpensesAmount: scalar,
      submittedExpensesByCurrency,
    };
  }

  async getActiveMembersSummary(organizationId: string): Promise<TeamSummaryMetrics> {
    const [row] = await this.database
      .select({
        activeMembers: sql<number>`count(*)::int`,
      })
      .from(organizationMemberships)
      .where(
        and(
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.status, 'ACTIVE')
        )
      );

    return {
      activeMembers: Number(row?.activeMembers || 0),
    };
  }
}
