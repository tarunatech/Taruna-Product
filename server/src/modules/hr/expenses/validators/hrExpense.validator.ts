import { z } from 'zod';
import { hrExpenseStatusEnum } from '../../../../database/schema/hr/expenses';

export const hrExpenseIdParamSchema = z.object({
  id: z.string().uuid('Invalid HR expense ID'),
});

export const createHrExpenseSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  title: z.string().min(1, 'Title is required').max(150),
  category: z.string().min(1, 'Category is required').max(100),
  amount: z.number().positive('Amount must be positive'),
  currency: z.string().max(10).default('USD'),
  expenseDate: z.string().min(1, 'Expense date is required'),
  description: z.string().max(500).optional().nullable(),
});

export const updateHrExpenseSchema = z.object({
  title: z.string().min(1).max(150).optional(),
  category: z.string().min(1).max(100).optional(),
  amount: z.number().positive().optional(),
  currency: z.string().max(10).optional(),
  expenseDate: z.string().optional(),
  description: z.string().max(500).optional().nullable(),
});

export const updateHrExpenseStatusSchema = z.object({
  status: z.enum(hrExpenseStatusEnum),
});

export const hrExpenseQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  employeeId: z.string().uuid().optional(),
  status: z.enum(hrExpenseStatusEnum).optional(),
  category: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
