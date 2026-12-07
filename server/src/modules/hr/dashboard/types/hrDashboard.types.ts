import { EffectiveSubscriptionStatus } from '../../../../platform/subscriptions/subscriptionEvaluator.service';
import { SummarySection } from '../../../../common/utils/moduleSummaryHelpers';

export interface HrSummaryEmployeesMetrics {
  activeEmployees: number;
  totalEmployees: number;
  onLeaveEmployees: number;
}

export interface HrSummaryDepartmentsMetrics {
  totalDepartments: number;
}

export interface HrSummaryAttendanceMetrics {
  /** UTC calendar date YYYY-MM-DD evaluated for today's attendance summary. */
  date: string;
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  halfDayCount: number;
  lateCount: number;
  /** Employees recorded with PRESENT, HALF_DAY, or LATE status for the target date. */
  checkedInCount: number;
  statusDistribution: Record<string, number>;
}

export interface HrSummaryLeaveMetrics {
  pendingLeaveRequests: number;
}

export interface HrSummaryExpenseCurrencyBucket {
  currency: string;
  amount: number;
  count: number;
}

export interface HrSummaryExpensesMetrics {
  submittedExpensesCount: number;
  hasMixedCurrencies: boolean;
  submittedExpensesAmount: number | null;
  submittedExpensesByCurrency: HrSummaryExpenseCurrencyBucket[];
}

export interface HrDashboardSummaryDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: EffectiveSubscriptionStatus;
  moduleAccessible: boolean;
  sections: {
    employees: SummarySection<HrSummaryEmployeesMetrics>;
    departments: SummarySection<HrSummaryDepartmentsMetrics>;
    attendance: SummarySection<HrSummaryAttendanceMetrics>;
    leave: SummarySection<HrSummaryLeaveMetrics>;
    expenses: SummarySection<HrSummaryExpensesMetrics>;
  };
}
