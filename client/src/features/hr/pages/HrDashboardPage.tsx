import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Building2, Clock, CalendarDays, Receipt } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatsCard } from '@/components/widgets/StatsCard';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useEmployees } from '../hooks/useEmployees';
import { useDepartments } from '../hooks/useDepartments';
import { useAttendance } from '../hooks/useAttendance';
import { useLeave } from '../hooks/useLeave';
import { useExpenses } from '../hooks/useExpenses';
import { LeaveStatusBadge, LeaveTypeBadge, HrExpenseStatusBadge } from '../components/HrBadges';
import { LeaveRequest, HrExpense } from '../types/hr.types';
import { formatHrDate, formatHrCurrency } from '../utils/formatters';

export const HrDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  const canViewEmployees = hasPermission('hr.employee.view');
  const canViewDepartments = hasPermission('hr.department.view');
  const canViewAttendance = hasPermission('hr.attendance.view');
  const canViewLeave = hasPermission('hr.leave.view');
  const canViewExpenses = hasPermission('hr.expense.view');

  const { data: employeesData } = useEmployees(
    { page: 1, limit: 5 },
    { enabled: canViewEmployees }
  );
  const { data: activeEmployeesData } = useEmployees(
    { page: 1, limit: 1, status: 'ACTIVE' },
    { enabled: canViewEmployees }
  );
  const { data: departmentsData } = useDepartments({ page: 1, limit: 5 });
  const { data: attendanceData } = useAttendance(
    { page: 1, limit: 5 },
    { enabled: canViewAttendance }
  );
  const { data: pendingLeaveData, isLoading: leaveLoading } = useLeave(
    { page: 1, limit: 5, status: 'PENDING' },
    { enabled: canViewLeave }
  );
  const { data: submittedExpensesData, isLoading: expensesLoading } = useExpenses(
    { page: 1, limit: 5, status: 'SUBMITTED' },
    { enabled: canViewExpenses }
  );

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
        </div>
      </div>

      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewEmployees && (
          <StatsCard
            title="Total Employees"
            value={String(employeesData?.total ?? 0)}
            change={`${activeEmployeesData?.total ?? 0} active`}
            isPositive={true}
            icon={<Users size={20} />}
          />
        )}
        {canViewDepartments && (
          <StatsCard
            title="Departments"
            value={String(departmentsData?.total ?? 0)}
            icon={<Building2 size={20} />}
          />
        )}
        {canViewAttendance && (
          <StatsCard
            title="Attendance Logs"
            value={String(attendanceData?.total ?? 0)}
            icon={<Clock size={20} />}
          />
        )}
        {canViewLeave && (
          <StatsCard
            title="Pending Leave Requests"
            value={String(pendingLeaveData?.total ?? 0)}
            icon={<CalendarDays size={20} />}
          />
        )}
        {canViewExpenses && (
          <StatsCard
            title="Submitted Expenses"
            value={String(submittedExpensesData?.total ?? 0)}
            icon={<Receipt size={20} />}
          />
        )}
      </div>

      {/* Pending Workflows */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '1.25rem',
        }}
      >
        {canViewLeave && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Pending Leave Requests</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/hr/leave')}>
                View All →
              </Button>
            </div>
            <DataTable
              columns={leaveColumns}
              data={pendingLeaveData?.data || []}
              isLoading={leaveLoading}
              emptyMessage="No pending leave requests."
            />
          </Card>
        )}

        {canViewExpenses && (
          <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Submitted Expense Claims</h3>
              <Button variant="ghost" size="sm" onClick={() => navigate('/hr/expenses')}>
                View All →
              </Button>
            </div>
            <DataTable
              columns={expenseColumns}
              data={submittedExpensesData?.data || []}
              isLoading={expensesLoading}
              emptyMessage="No submitted expense claims."
            />
          </Card>
        )}
      </div>
    </div>
  );
};
