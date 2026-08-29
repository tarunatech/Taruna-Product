import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';
import { PermissionDefinition } from '../../../platform/contracts/rbac/rbac.types';

export const HR_PERMISSIONS: PermissionDefinition[] = [
  // ─── Employee Permissions ────────────────────────────────────────────────────
  {
    key: 'hr.employee.view',
    name: 'View Employees',
    description: 'Allows viewing employee directory and profiles',
    group: 'Employees',
    module: 'hr',
  },
  {
    key: 'hr.employee.create',
    name: 'Create Employee',
    description: 'Allows creating new employee records',
    group: 'Employees',
    module: 'hr',
  },
  {
    key: 'hr.employee.edit',
    name: 'Edit Employee',
    description: 'Allows updating existing employee information',
    group: 'Employees',
    module: 'hr',
  },
  {
    key: 'hr.employee.delete',
    name: 'Delete Employee',
    description: 'Allows deleting employee records',
    group: 'Employees',
    module: 'hr',
  },
  // ─── Department Permissions ──────────────────────────────────────────────────
  {
    key: 'hr.department.view',
    name: 'View Departments',
    description: 'Allows viewing department list and details',
    group: 'Departments',
    module: 'hr',
  },
  {
    key: 'hr.department.create',
    name: 'Create Department',
    description: 'Allows creating new departments',
    group: 'Departments',
    module: 'hr',
  },
  {
    key: 'hr.department.edit',
    name: 'Edit Department',
    description: 'Allows updating department information',
    group: 'Departments',
    module: 'hr',
  },
  {
    key: 'hr.department.delete',
    name: 'Delete Department',
    description: 'Allows deleting departments',
    group: 'Departments',
    module: 'hr',
  },
  // ─── Attendance Permissions ──────────────────────────────────────────────────
  {
    key: 'hr.attendance.view',
    name: 'View Attendance',
    description: 'Allows viewing attendance records',
    group: 'Attendance',
    module: 'hr',
  },
  {
    key: 'hr.attendance.create',
    name: 'Record Attendance',
    description: 'Allows recording check-in and check-out attendance',
    group: 'Attendance',
    module: 'hr',
  },
  {
    key: 'hr.attendance.edit',
    name: 'Edit Attendance',
    description: 'Allows editing and correcting attendance records',
    group: 'Attendance',
    module: 'hr',
  },
  {
    key: 'hr.attendance.delete',
    name: 'Delete Attendance',
    description: 'Allows deleting attendance records',
    group: 'Attendance',
    module: 'hr',
  },
  // ─── Leave Permissions ───────────────────────────────────────────────────────
  {
    key: 'hr.leave.view',
    name: 'View Leave',
    description: 'Allows viewing leave requests and balances',
    group: 'Leave',
    module: 'hr',
  },
  {
    key: 'hr.leave.create',
    name: 'Apply Leave',
    description: 'Allows submitting leave requests',
    group: 'Leave',
    module: 'hr',
  },
  {
    key: 'hr.leave.approve',
    name: 'Approve Leave',
    description: 'Allows approving or rejecting leave requests',
    group: 'Leave',
    module: 'hr',
  },
  {
    key: 'hr.leave.delete',
    name: 'Delete Leave',
    description: 'Allows deleting pending leave requests',
    group: 'Leave',
    module: 'hr',
  },
  // ─── Expense Permissions ─────────────────────────────────────────────────────
  {
    key: 'hr.expense.view',
    name: 'View Expenses',
    description: 'Allows viewing employee expense claims',
    group: 'Expenses',
    module: 'hr',
  },
  {
    key: 'hr.expense.create',
    name: 'Submit Expense',
    description: 'Allows submitting new expense claims',
    group: 'Expenses',
    module: 'hr',
  },
  {
    key: 'hr.expense.approve',
    name: 'Approve Expense',
    description: 'Allows approving or rejecting expense claims',
    group: 'Expenses',
    module: 'hr',
  },
  {
    key: 'hr.expense.delete',
    name: 'Delete Expense',
    description: 'Allows deleting pending or rejected expense claims',
    group: 'Expenses',
    module: 'hr',
  },
];

// Register HR permissions into platform registry
PermissionRegistry.register(HR_PERMISSIONS);
