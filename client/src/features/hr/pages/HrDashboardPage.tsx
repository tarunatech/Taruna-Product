import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Building2, Clock, CalendarDays, Receipt, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatsCard } from '@/components/widgets/StatsCard';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { formatDashboardCurrency } from '@/features/dashboard/utils/tenantDashboardHelpers';
import { classifyDashboardApiError } from '@/utils/apiError';
import { useHrDashboard } from '../hooks/useHrDashboard';
import { useLeave } from '../hooks/useLeave';
import { useExpenses } from '../hooks/useExpenses';
import { LeaveStatusBadge, LeaveTypeBadge, HrExpenseStatusBadge } from '../components/HrBadges';
import { LeaveRequest, HrExpense, HrSummarySection } from '../types/hr.types';
import { formatHrDate, formatHrCurrency } from '../utils/formatters';

function resolveHrSectionProps<T>(
  summaryLoading: boolean,
  summaryError: unknown,
  isSummaryError: boolean,
  section: HrSummarySection<T> | undefined,
  pickValue: (metrics: T) => string | number,
  pickSubtitle: (metrics: T) => string | undefined
): {
  value: string | number | undefined;
  subtitle?: string;
  isLoading: boolean;
  isError: boolean;
  errorText?: string;
} {
  if (summaryLoading) {
    return { value: undefined, subtitle: '', isLoading: true, isError: false };
  }
  if (isSummaryError) {
    const classified = classifyDashboardApiError(summaryError);
    return {
      value: undefined,
      isLoading: false,
      isError: true,
      errorText: classified.shortLabel,
    };
  }
  if (!section || !section.isAccessible || section.availability !== 'available' || !section.metrics) {
    return {
      value: undefined,
      isLoading: false,
      isError: true,
      errorText: section?.availability === 'module_disabled' ? 'Module disabled' : 'Restricted',
    };
  }
  return {
    value: pickValue(section.metrics),
    subtitle: pickSubtitle(section.metrics),
    isLoading: false,
    isError: false,
  };
}

export const HrDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();

  const canViewEmployees = hasPermission('hr.employee.view');
  const canViewDepartments = hasPermission('hr.department.view');
  const canViewAttendance = hasPermission('hr.attendance.view');
  const canViewLeave = hasPermission('hr.leave.view');
  const canViewExpenses = hasPermission('hr.expense.view');
  const canViewAnyHr =
    canViewEmployees || canViewDepartments || canViewAttendance || canViewLeave || canViewExpenses;

  const summaryQuery = useHrDashboard({
    enabled: !permissionsLoading && canViewAnyHr,
  });

  // Pending workflow tables fetched strictly with limit: 5 only when corresponding permission exists
  const {
    data: pendingLeaveData,
    isLoading: leaveLoading,
    isError: leaveIsError,
    error: leaveError,
    refetch: refetchLeave,
  } = useLeave({ page: 1, limit: 5, status: 'PENDING' }, { enabled: !permissionsLoading && canViewLeave });

  const {
    data: submittedExpensesData,
    isLoading: expensesLoading,
    isError: expensesIsError,
    error: expensesError,
    refetch: refetchExpenses,
  } = useExpenses({ page: 1, limit: 5, status: 'SUBMITTED' }, { enabled: !permissionsLoading && canViewExpenses });

  if (permissionsLoading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Loading Human Resources...
      </div>
    );
  }

  const sections = summaryQuery.data?.sections;
  const attendanceMetrics =
    sections?.attendance.availability === 'available' ? sections.attendance.metrics : null;
  const expensesMetrics =
    sections?.expenses.availability === 'available' ? sections.expenses.metrics : null;

  const summaryErrorInfo = summaryQuery.isError
    ? classifyDashboardApiError(summaryQuery.error, 'Failed to load HR summary metrics.')
    : null;
  const leaveErrorInfo = leaveIsError
    ? classifyDashboardApiError(leaveError, 'Failed to load pending leave requests.')
    : null;
  const expensesErrorInfo = expensesIsError
    ? classifyDashboardApiError(expensesError, 'Failed to load submitted expense claims.')
    : null;

  const leaveColumns: Column<LeaveRequest>[] = [
    {
      header: 'Employee',
      render: (l) =>
        l.employee ? `${l.employee.firstName} ${l.employee.lastName}` : l.employeeId,
    },
    { header: 'Type', render: (l) => <LeaveTypeBadge type={l.leaveType} /> },
    { header: 'Days', render: (l) => l.totalDays },
    { header: 'Start', render: (l) => formatHrDate(l.startDate) },
    { header: 'Status', render: (l) => <LeaveStatusBadge status={l.status} /> },
  ];

  const expenseColumns: Column<HrExpense>[] = [
    { header: 'Title', render: (ex) => ex.title },
    {
      header: 'Employee',
      render: (ex) =>
        ex.employee ? `${ex.employee.firstName} ${ex.employee.lastName}` : ex.employeeId,
    },
    { header: 'Amount', render: (ex) => formatHrCurrency(ex.amount, ex.currency) },
    { header: 'Status', render: (ex) => <HrExpenseStatusBadge status={ex.status} /> },
  ];

  const employeesProps = resolveHrSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.employees,
    (m) => m.totalEmployees,
    (m) => `${m.activeEmployees} active`
  );
  const departmentsProps = resolveHrSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.departments,
    (m) => m.totalDepartments,
    () => 'Active departments'
  );
  const attendanceProps = resolveHrSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.attendance,
    (m) => m.checkedInCount,
    (m) => `${m.totalRecords} logged (${m.date})`
  );
  const leaveProps = resolveHrSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.leave,
    (m) => m.pendingLeaveRequests,
    () => 'Awaiting approval'
  );
  const expensesProps = resolveHrSectionProps(
    summaryQuery.isLoading,
    summaryQuery.error,
    summaryQuery.isError,
    sections?.expenses,
    (m) => m.submittedExpensesCount,
    () => 'Pending review'
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Human Resources</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Workforce overview, attendance, leave approvals, and expense claims.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {canViewEmployees && (
            <Button variant="secondary" onClick={() => navigate('/hr/employees')}>
              <Users size={15} /> Employees
            </Button>
          )}
          {canViewDepartments && (
            <Button variant="secondary" onClick={() => navigate('/hr/departments')}>
              <Building2 size={15} /> Departments
            </Button>
          )}
          {canViewAttendance && (
            <Button variant="secondary" onClick={() => navigate('/hr/attendance')}>
              <Clock size={15} /> Attendance
            </Button>
          )}
          {canViewLeave && (
            <Button variant="secondary" onClick={() => navigate('/hr/leave')}>
              <CalendarDays size={15} /> Leave
            </Button>
          )}
          {canViewExpenses && (
            <Button variant="primary" onClick={() => navigate('/hr/expenses')}>
              <Receipt size={15} /> Expenses
            </Button>
          )}
        </div>
      </div>

      {summaryErrorInfo && (
        <div
          role="alert"
          style={{
            padding: '0.85rem 1rem',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-color)',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
            {summaryErrorInfo.userMessage}
          </span>
          {summaryErrorInfo.canRetry && (
            <Button variant="secondary" size="sm" onClick={() => void summaryQuery.refetch()}>
              <RefreshCw size={13} /> Retry Summary
            </Button>
          )}
        </div>
      )}

      {/* KPI Cards (from SQL summary endpoint) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewEmployees && (
          <StatsCard title="Total Employees" {...employeesProps} icon={<Users size={20} />} />
        )}
        {canViewDepartments && (
          <StatsCard title="Departments" {...departmentsProps} icon={<Building2 size={20} />} />
        )}
        {canViewAttendance && (
          <StatsCard
            title={
              attendanceMetrics
                ? `Today's Attendance (${attendanceMetrics.date})`
                : "Today's Attendance"
            }
            {...attendanceProps}
            icon={<Clock size={20} />}
          />
        )}
        {canViewLeave && (
          <StatsCard title="Pending Leave Requests" {...leaveProps} icon={<CalendarDays size={20} />} />
        )}
        {canViewExpenses && (
          <StatsCard title="Submitted Expenses" {...expensesProps} icon={<Receipt size={20} />} />
        )}
      </div>

      {/* Submitted Expenses by Currency Strip */}
      {canViewExpenses && expensesMetrics && expensesMetrics.submittedExpensesByCurrency.length > 0 && (
        <Card style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
              Submitted Expense Claims by Currency
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Separated by currency without FX conversion
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
            {expensesMetrics.submittedExpensesByCurrency.map((bucket) => (
              <div
                key={bucket.currency}
                style={{
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.82rem',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '0.6rem',
                }}
              >
                <strong>{bucket.currency}</strong>
                <span>
                  {formatDashboardCurrency(bucket.amount, bucket.currency)} ({bucket.count})
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Pending Workflows */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewLeave && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Pending Leave Requests</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/hr/leave')}>
                View All →
              </Button>
            </div>
            {leaveErrorInfo ? (
              <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
                  {leaveErrorInfo.userMessage}
                </span>
                {leaveErrorInfo.canRetry && (
                  <Button variant="secondary" size="sm" onClick={() => void refetchLeave()}>
                    <RefreshCw size={12} /> Retry
                  </Button>
                )}
              </div>
            ) : (
              <DataTable
                columns={leaveColumns}
                data={pendingLeaveData?.data || []}
                isLoading={leaveLoading}
                emptyMessage="No pending leave requests."
              />
            )}
          </Card>
        )}

        {canViewExpenses && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Submitted Expense Claims</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/hr/expenses')}>
                View All →
              </Button>
            </div>
            {expensesErrorInfo ? (
              <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--danger)' }}>
                  {expensesErrorInfo.userMessage}
                </span>
                {expensesErrorInfo.canRetry && (
                  <Button variant="secondary" size="sm" onClick={() => void refetchExpenses()}>
                    <RefreshCw size={12} /> Retry
                  </Button>
                )}
              </div>
            ) : (
              <DataTable
                columns={expenseColumns}
                data={submittedExpensesData?.data || []}
                isLoading={expensesLoading}
                emptyMessage="No submitted expense claims."
              />
            )}
          </Card>
        )}
      </div>
    </div>
  );
};
