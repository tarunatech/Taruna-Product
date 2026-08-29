import { z } from 'zod';

export const employeeIdParamSchema = z.object({
  id: z.string().uuid('Invalid employee ID'),
});

export const createEmployeeSchema = z.object({
  employeeCode:   z.string().min(1).max(50).optional(),
  firstName:      z.string().min(1, 'First name is required').max(100),
  lastName:       z.string().min(1, 'Last name is required').max(100),
  email:          z.string().email('Invalid email address'),
  phone:          z.string().max(20).optional().nullable(),
  departmentId:   z.string().uuid('Invalid department ID').optional().nullable(),
  designation:    z.string().max(100).optional().nullable(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']).default('FULL_TIME'),
  joiningDate:    z.string().datetime().optional(),
  salary:         z.number().min(0).optional().nullable(),
  status:         z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED']).default('ACTIVE'),
  address:        z.string().max(500).optional().nullable(),
  city:           z.string().max(100).optional().nullable(),
  notes:          z.string().max(1000).optional().nullable(),
});

export const updateEmployeeSchema = z.object({
  firstName:      z.string().min(1).max(100).optional(),
  lastName:       z.string().min(1).max(100).optional(),
  email:          z.string().email().optional(),
  phone:          z.string().max(20).optional().nullable(),
  departmentId:   z.string().uuid().optional().nullable(),
  designation:    z.string().max(100).optional().nullable(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']).optional(),
  salary:         z.number().min(0).optional().nullable(),
  address:        z.string().max(500).optional().nullable(),
  city:           z.string().max(100).optional().nullable(),
  notes:          z.string().max(1000).optional().nullable(),
});

export const updateEmployeeStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED']),
});

export const employeeQuerySchema = z.object({
  page:           z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit:          z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  search:         z.string().optional(),
  status:         z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED']).optional(),
  departmentId:   z.string().uuid().optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']).optional(),
});
