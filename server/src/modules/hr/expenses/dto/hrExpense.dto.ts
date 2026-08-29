import { z } from 'zod';
import {
  createHrExpenseSchema,
  updateHrExpenseSchema,
  updateHrExpenseStatusSchema,
  hrExpenseQuerySchema,
} from '../validators/hrExpense.validator';
import { HrExpenseStatus } from '../types/hrExpense.types';

export type CreateHrExpenseDto = z.infer<typeof createHrExpenseSchema>;
export type UpdateHrExpenseDto = z.infer<typeof updateHrExpenseSchema>;
export type UpdateHrExpenseStatusDto = z.infer<typeof updateHrExpenseStatusSchema>;
export type HrExpenseQueryDto = z.infer<typeof hrExpenseQuerySchema>;

export interface HrExpenseEmployeeSummaryDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeCode: string;
}

export interface HrExpenseResponseDto {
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
  employee?: HrExpenseEmployeeSummaryDto | null;
}

export interface HrExpenseListResponseDto {
  data: HrExpenseResponseDto[];
  total: number;
  page: number;
  limit: number;
}
