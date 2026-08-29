import { z } from 'zod';
import {
  createLeaveSchema,
  updateLeaveSchema,
  updateLeaveStatusSchema,
  leaveQuerySchema,
} from '../validators/leave.validator';
import { LeaveStatus, LeaveType } from '../types/leave.types';

export type CreateLeaveDto = z.infer<typeof createLeaveSchema>;
export type UpdateLeaveDto = z.infer<typeof updateLeaveSchema>;
export type UpdateLeaveStatusDto = z.infer<typeof updateLeaveStatusSchema>;
export type LeaveQueryDto = z.infer<typeof leaveQuerySchema>;

export interface LeaveEmployeeSummaryDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeCode: string;
}

export interface LeaveResponseDto {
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
  employee?: LeaveEmployeeSummaryDto | null;
}

export interface LeaveListResponseDto {
  data: LeaveResponseDto[];
  total: number;
  page: number;
  limit: number;
}
