import { RouteObject } from 'react-router-dom';
import { RequirePermission } from '@/components/common/RequirePermission';
import { HrDashboardPage } from './pages/HrDashboardPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { EmployeeDetailPage } from './pages/EmployeeDetailPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { AttendancePage } from './pages/AttendancePage';
import { LeavePage } from './pages/LeavePage';
import { ExpensesPage } from './pages/ExpensesPage';

const AccessDenied = () => (
  <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
    You do not have permission to view this HR module.
  </div>
);

export const hrRoutes: RouteObject[] = [
  {
    path: 'hr',
    element: (
      <RequirePermission
        anyPermission={[
          'hr.employee.view',
          'hr.department.view',
          'hr.attendance.view',
          'hr.leave.view',
          'hr.expense.view',
        ]}
        fallback={<AccessDenied />}
      >
        <HrDashboardPage />
      </RequirePermission>
    ),
  },
  {
    path: 'hr/employees',
    element: (
      <RequirePermission permission="hr.employee.view" fallback={<AccessDenied />}>
        <EmployeesPage />
      </RequirePermission>
    ),
  },
  {
    path: 'hr/employees/:id',
    element: (
      <RequirePermission permission="hr.employee.view" fallback={<AccessDenied />}>
        <EmployeeDetailPage />
      </RequirePermission>
    ),
  },
  {
    path: 'hr/departments',
    element: (
      <RequirePermission permission="hr.department.view" fallback={<AccessDenied />}>
        <DepartmentsPage />
      </RequirePermission>
    ),
  },
  {
    path: 'hr/attendance',
    element: (
      <RequirePermission permission="hr.attendance.view" fallback={<AccessDenied />}>
        <AttendancePage />
      </RequirePermission>
    ),
  },
  {
    path: 'hr/leave',
    element: (
      <RequirePermission permission="hr.leave.view" fallback={<AccessDenied />}>
        <LeavePage />
      </RequirePermission>
    ),
  },
  {
    path: 'hr/expenses',
    element: (
      <RequirePermission permission="hr.expense.view" fallback={<AccessDenied />}>
        <ExpensesPage />
      </RequirePermission>
    ),
  },
];
