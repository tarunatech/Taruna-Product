export interface HrPaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

// ─── Enums ────────────────────────────────────────────────────────────────────

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
export type EmployeeStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE' | 'TERMINATED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LATE';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LeaveType = 'CASUAL' | 'SICK' | 'ANNUAL' | 'UNPAID' | 'MATERNITY' | 'PATERNITY';
export type HrExpenseStatus = 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID';

// ─── Shared Summaries ─────────────────────────────────────────────────────────

export interface HrEmployeeSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeCode: string;
}

export interface EmployeeDepartmentSummary {
  id: string;
  name: string;
  code: string | null;
}

// ─── Departments ──────────────────────────────────────────────────────────────

export interface Department {
  id: string;
  organizationId: string;
  name: string;
  code: string | null;
  parentId: string | null;
  parentName: string | null;
  managerId: string | null;
  managerName: string | null;
  description?: string | null;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDepartmentInput {
  name: string;
  code?: string | null;
  parentId?: string | null;
  managerId?: string | null;
  description?: string | null;
}

export interface UpdateDepartmentInput extends CreateDepartmentInput {
  id: string;
}

// ─── Employees ────────────────────────────────────────────────────────────────

export interface Employee {
  id: string;
  organizationId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  departmentId: string | null;
  departmentName?: string | null;
  department?: EmployeeDepartmentSummary;
  designation: string | null;
  employmentType: EmploymentType;
  joiningDate: string | null;
  salary?: number | null;
  status: EmployeeStatus;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmployeeInput {
  employeeCode?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  departmentId?: string | null;
  designation?: string | null;
  employmentType: EmploymentType;
  joiningDate?: string;
  salary?: number | null;
  status: EmployeeStatus;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
}

export interface UpdateEmployeeInput {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string | null;
  departmentId?: string | null;
  designation?: string | null;
  employmentType?: EmploymentType;
  salary?: number | null;
  address?: string | null;
  city?: string | null;
  notes?: string | null;
}

// ─── Attendance ───────────────────────────────────────────────────────────────

export interface AttendanceRecord {
  id: string;
  organizationId: string;
  employeeId: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: AttendanceStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  employee?: HrEmployeeSummary | null;
}

export interface CreateAttendanceInput {
  employeeId: string;
  date: string;
  checkIn?: string | null;
  checkOut?: string | null;
  status: AttendanceStatus;
  notes?: string | null;
}

export interface UpdateAttendanceInput {
  id: string;
  employeeId?: string;
  date?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  status?: AttendanceStatus;
  notes?: string | null;
}

// ─── Leave ────────────────────────────────────────────────────────────────────

export interface LeaveRequest {
  id: string;
  organizationId: string;
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: LeaveStatus;
  approvedById: string | null;
  createdAt: string;
  updatedAt: string;
  employee?: HrEmployeeSummary | null;
}

export interface CreateLeaveInput {
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason?: string | null;
}

export interface UpdateLeaveInput {
  id: string;
  leaveType?: LeaveType;
  startDate?: string;
  endDate?: string;
  totalDays?: number;
  reason?: string | null;
}

// ─── Expenses ─────────────────────────────────────────────────────────────────

export interface HrExpense {
  id: string;
  organizationId: string;
  employeeId: string;
  title: string;
  category: string;
  amount: number;
  currency: string;
  expenseDate: string;
  description: string | null;
  status: HrExpenseStatus;
  approvedById: string | null;
  createdAt: string;
  updatedAt: string;
  employee?: HrEmployeeSummary | null;
}

export interface CreateHrExpenseInput {
  employeeId: string;
  title: string;
  category: string;
  amount: number;
  currency: string;
  expenseDate: string;
  description?: string | null;
}

export interface UpdateHrExpenseInput {
  id: string;
  title?: string;
  category?: string;
  amount?: number;
  currency?: string;
  expenseDate?: string;
  description?: string | null;
}

// ─── HR Dashboard Summary ────────────────────────────────────────────────────
export type HrSummarySectionAvailability =
  | 'available'
  | 'workspace_restricted'
  | 'module_disabled'
  | 'permission_denied';

export interface HrSummarySection<T> {
  availability: HrSummarySectionAvailability;
  isAccessible: boolean;
  metrics: T | null;
}

export interface HrExpenseCurrencySummary {
  currency: string;
  amount: number;
  count: number;
}

export interface HrDashboardSummaryDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: string;
  moduleAccessible: boolean;
  sections: {
    employees: HrSummarySection<{
      activeEmployees: number;
      totalEmployees: number;
      onLeaveEmployees: number;
    }>;
    departments: HrSummarySection<{ totalDepartments: number }>;
    attendance: HrSummarySection<{
      date: string;
      totalRecords: number;
      presentCount: number;
      absentCount: number;
      halfDayCount: number;
      lateCount: number;
      checkedInCount: number;
      statusDistribution: Record<string, number>;
    }>;
    leave: HrSummarySection<{ pendingLeaveRequests: number }>;
    expenses: HrSummarySection<{
      submittedExpensesCount: number;
      hasMixedCurrencies: boolean;
      submittedExpensesAmount: number | null;
      submittedExpensesByCurrency: HrExpenseCurrencySummary[];
    }>;
  };
}
