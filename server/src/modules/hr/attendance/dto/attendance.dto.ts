import { z } from 'zod';
import {
  createAttendanceSchema,
  updateAttendanceSchema,
  attendanceQuerySchema,
} from '../validators/attendance.validator';
import { AttendanceStatus } from '../types/attendance.types';

export type CreateAttendanceDto = z.infer<typeof createAttendanceSchema>;
export type UpdateAttendanceDto = z.infer<typeof updateAttendanceSchema>;
export type AttendanceQueryDto = z.infer<typeof attendanceQuerySchema>;

export interface AttendanceEmployeeSummaryDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeCode: string;
}

export interface AttendanceResponseDto {
  id: string;
  organizationId: string;
  employeeId: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: AttendanceStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  employee?: AttendanceEmployeeSummaryDto | null;
}

export interface AttendanceListResponseDto {
  data: AttendanceResponseDto[];
  total: number;
  page: number;
  limit: number;
}
