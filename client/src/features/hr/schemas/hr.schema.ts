import { z } from 'zod';
import type {
  EmploymentType,
  EmployeeStatus,
  AttendanceStatus,
  LeaveStatus,
  LeaveType,
  HrExpenseStatus,
} from '../types/hr.types';

export const employmentTypeList: EmploymentType[] = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'];
export const employeeStatusList: EmployeeStatus[] = ['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED'];
export const attendanceStatusList: AttendanceStatus[] = ['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE'];
export const leaveStatusList: LeaveStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];
export const leaveTypeList: LeaveType[] = ['CASUAL', 'SICK', 'ANNUAL', 'UNPAID', 'MATERNITY', 'PATERNITY'];
export const hrExpenseStatusList: HrExpenseStatus[] = ['SUBMITTED', 'APPROVED', 'REJECTED', 'PAID'];

export const departmentFormSchema = z.object({
  name: z.string().min(1, 'Department name is required').max(150),
  code: z.string().max(20).optional().or(z.literal('')),
  parentId: z.string().uuid('Invalid parent department').optional().or(z.literal('')),
  managerId: z.string().uuid('Invalid manager').optional().or(z.literal('')),
  description: z.string().max(500).optional().or(z.literal('')),
});

export const employeeFormSchema = z.object({
  employeeCode: z.string().max(50).optional().or(z.literal('')),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Invalid email address'),
  phone: z.string().max(20).optional().or(z.literal('')),
  departmentId: z.string().uuid('Invalid department').optional().or(z.literal('')),
  designation: z.string().max(100).optional().or(z.literal('')),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']),
  joiningDate: z.string().optional().or(z.literal('')),
  salary: z.union([z.number().min(0, 'Salary must be >= 0'), z.nan()]).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED']),
  address: z.string().max(500).optional().or(z.literal('')),
  city: z.string().max(100).optional().or(z.literal('')),
  notes: z.string().max(1000).optional().or(z.literal('')),
});

export const attendanceFormSchema = z.object({
  employeeId: z.string().uuid('Employee is required'),
  date: z.string().min(1, 'Date is required'),
  checkIn: z.string().optional().or(z.literal('')),
  checkOut: z.string().optional().or(z.literal('')),
  status: z.enum(['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE']),
  notes: z.string().max(500).optional().or(z.literal('')),
});

export const leaveFormSchema = z.object({
  employeeId: z.string().uuid('Employee is required'),
  leaveType: z.enum(['CASUAL', 'SICK', 'ANNUAL', 'UNPAID', 'MATERNITY', 'PATERNITY']),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  totalDays: z.number().positive('Total days must be positive'),
  reason: z.string().max(500).optional().or(z.literal('')),
});

export const hrExpenseFormSchema = z.object({
  employeeId: z.string().uuid('Employee is required'),
  title: z.string().min(1, 'Title is required').max(150),
  category: z.string().min(1, 'Category is required').max(100),
  amount: z.number().positive('Amount must be positive'),
  currency: z.string().min(1).max(10).default('USD'),
  expenseDate: z.string().min(1, 'Expense date is required'),
  description: z.string().max(500).optional().or(z.literal('')),
});
