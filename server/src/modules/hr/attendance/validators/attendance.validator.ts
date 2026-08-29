import { z } from 'zod';
import { attendanceStatusEnum } from '../../../../database/schema/hr/attendance';

export const attendanceIdParamSchema = z.object({
  id: z.string().uuid('Invalid attendance ID'),
});

export const createAttendanceSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  date: z.string().min(1, 'Date is required'),
  checkIn: z.string().optional().nullable(),
  checkOut: z.string().optional().nullable(),
  status: z.enum(attendanceStatusEnum).default('PRESENT'),
  notes: z.string().max(500).optional().nullable(),
});

export const updateAttendanceSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID').optional(),
  date: z.string().optional(),
  checkIn: z.string().optional().nullable(),
  checkOut: z.string().optional().nullable(),
  status: z.enum(attendanceStatusEnum).optional(),
  notes: z.string().max(500).optional().nullable(),
});

export const attendanceQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  employeeId: z.string().uuid().optional(),
  status: z.enum(attendanceStatusEnum).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
