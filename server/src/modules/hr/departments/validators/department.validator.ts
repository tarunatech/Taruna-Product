import { z } from 'zod';

export const departmentIdParamSchema = z.object({
  id: z.string().uuid('Invalid department ID'),
});

export const createDepartmentSchema = z.object({
  name:        z.string().min(1, 'Department name is required').max(150),
  code:        z.string().min(1).max(20).optional().nullable(),
  parentId:    z.string().uuid('Invalid parent department ID').optional().nullable(),
  managerId:   z.string().uuid('Invalid manager ID').optional().nullable(),
  description: z.string().max(500).optional().nullable(),
});

export const updateDepartmentSchema = z.object({
  name:        z.string().min(1).max(150).optional(),
  code:        z.string().min(1).max(20).optional().nullable(),
  parentId:    z.string().uuid().optional().nullable(),
  managerId:   z.string().uuid().optional().nullable(),
  description: z.string().max(500).optional().nullable(),
});

export const departmentQuerySchema = z.object({
  page:     z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit:    z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  search:   z.string().optional(),
  parentId: z.string().uuid().optional(),
});
