import { RouteObject } from 'react-router-dom';
import { RoutePermissionGuard } from '@/components/common/RequirePermission';
import { HrDashboardPage } from './pages/HrDashboardPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { EmployeeDetailPage } from './pages/EmployeeDetailPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { AttendancePage } from './pages/AttendancePage';
import { LeavePage } from './pages/LeavePage';
import { ExpensesPage } from './pages/ExpensesPage';

const HR_ACCESS_DENIED_MESSAGE = 'You do not have permission to access this HR module view.';

export const hrRoutes: RouteObject[] = [
  {
    path: 'hr',
    element: (
      <RoutePermissionGuard
        anyPermission={[
          'hr.employee.view',
          'hr.department.view',
          'hr.attendance.view',
          'hr.leave.view',
          'hr.expense.view',
        ]}
        message={HR_ACCESS_DENIED_MESSAGE}
      >
        <HrDashboardPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'hr/employees',
    element: (
      <RoutePermissionGuard permission="hr.employee.view" message={HR_ACCESS_DENIED_MESSAGE}>
        <EmployeesPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'hr/employees/:id',
    element: (
      <RoutePermissionGuard permission="hr.employee.view" message={HR_ACCESS_DENIED_MESSAGE}>
        <EmployeeDetailPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'hr/departments',
    element: (
      <RoutePermissionGuard permission="hr.department.view" message={HR_ACCESS_DENIED_MESSAGE}>
        <DepartmentsPage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'hr/attendance',
    element: (
      <RoutePermissionGuard permission="hr.attendance.view" message={HR_ACCESS_DENIED_MESSAGE}>
        <AttendancePage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'hr/leave',
    element: (
      <RoutePermissionGuard permission="hr.leave.view" message={HR_ACCESS_DENIED_MESSAGE}>
        <LeavePage />
      </RoutePermissionGuard>
    ),
  },
  {
    path: 'hr/expenses',
    element: (
      <RoutePermissionGuard permission="hr.expense.view" message={HR_ACCESS_DENIED_MESSAGE}>
        <ExpensesPage />
      </RoutePermissionGuard>
    ),
  },
];
