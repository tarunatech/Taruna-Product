import { z } from 'zod';
import { leaveStatusEnum, leaveTypeEnum } from '../../../../database/schema/hr/leave';

export const leaveIdParamSchema = z.object({
  id: z.string().uuid('Invalid leave request ID'),
});

export const createLeaveSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  leaveType: z.enum(leaveTypeEnum),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  totalDays: z.number().positive('Total days must be positive'),
  reason: z.string().max(500).optional().nullable(),
});

export const updateLeaveSchema = z.object({
  leaveType: z.enum(leaveTypeEnum).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  totalDays: z.number().positive().optional(),
  reason: z.string().max(500).optional().nullable(),
});

export const updateLeaveStatusSchema = z.object({
  status: z.enum(leaveStatusEnum),
});

export const leaveQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  employeeId: z.string().uuid().optional(),
  status: z.enum(leaveStatusEnum).optional(),
  leaveType: z.enum(leaveTypeEnum).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
