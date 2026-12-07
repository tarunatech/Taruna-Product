import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  attendance,
  departments,
  employees,
  hrExpenses,
  leaveRequests,
} from '../../../../database/schema';
import {
  normalizedCurrencySql,
  resolveSingleCurrencyScalar,
} from '../../../../common/utils/moduleSummaryHelpers';
import {
  HrSummaryAttendanceMetrics,
  HrSummaryDepartmentsMetrics,
  HrSummaryEmployeesMetrics,
  HrSummaryExpenseCurrencyBucket,
  HrSummaryExpensesMetrics,
  HrSummaryLeaveMetrics,
} from '../types/hrDashboard.types';

export function resolveUtcDayWindow(now: Date = new Date()): {
  date: string;
  start: Date;
  endExclusive: Date;
} {
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  const endExclusive = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
  );
  return {
    date: start.toISOString().slice(0, 10),
    start,
    endExclusive,
  };
}

export class HrDashboardRepository {
  constructor(private database = db) {}

  async getEmployeesSummary(organizationId: string): Promise<HrSummaryEmployeesMetrics> {
    // Only aggregates status counts; never selects salary or personal PII columns.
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
    let onLeaveEmployees = 0;

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalEmployees += cnt;
      if (row.status === 'ACTIVE') {
        activeEmployees += cnt;
      } else if (row.status === 'ON_LEAVE') {
        onLeaveEmployees += cnt;
      }
    }

    return {
      activeEmployees,
      totalEmployees,
      onLeaveEmployees,
    };
  }

  async getDepartmentsSummary(organizationId: string): Promise<HrSummaryDepartmentsMetrics> {
    const [row] = await this.database
      .select({
        totalDepartments: sql<number>`count(*)::int`,
      })
      .from(departments)
      .where(eq(departments.organizationId, organizationId));

    return {
      totalDepartments: Number(row?.totalDepartments || 0),
    };
  }

  async getTodayAttendanceSummary(
    organizationId: string,
    now: Date = new Date()
  ): Promise<HrSummaryAttendanceMetrics> {
    const { date, start, endExclusive } = resolveUtcDayWindow(now);

    const rows = await this.database
      .select({
        status: attendance.status,
        count: sql<number>`count(*)::int`,
      })
      .from(attendance)
      .where(
        and(
          eq(attendance.organizationId, organizationId),
          gte(attendance.date, start),
          lt(attendance.date, endExclusive)
        )
      )
      .groupBy(attendance.status);

    let totalRecords = 0;
    let presentCount = 0;
    let absentCount = 0;
    let halfDayCount = 0;
    let lateCount = 0;
    const statusDistribution: Record<string, number> = {};

    for (const row of rows) {
      const cnt = Number(row.count || 0);
      totalRecords += cnt;
      statusDistribution[row.status] = cnt;
      if (row.status === 'PRESENT') presentCount += cnt;
      else if (row.status === 'ABSENT') absentCount += cnt;
      else if (row.status === 'HALF_DAY') halfDayCount += cnt;
      else if (row.status === 'LATE') lateCount += cnt;
    }

    const checkedInCount = presentCount + halfDayCount + lateCount;

    return {
      date,
      totalRecords,
      presentCount,
      absentCount,
      halfDayCount,
      lateCount,
      checkedInCount,
      statusDistribution,
    };
  }

  async getLeaveSummary(organizationId: string): Promise<HrSummaryLeaveMetrics> {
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

  async getExpensesSummary(organizationId: string): Promise<HrSummaryExpensesMetrics> {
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
    const submittedExpensesByCurrency: HrSummaryExpenseCurrencyBucket[] = rows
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
}
