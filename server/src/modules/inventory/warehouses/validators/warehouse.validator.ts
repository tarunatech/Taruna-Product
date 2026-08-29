import { z } from 'zod';

export const warehouseIdParamSchema = z.object({
  id: z.string().uuid('Invalid warehouse ID'),
});

export const createWarehouseSchema = z.object({
  name: z.string().min(2, 'Warehouse name must be at least 2 characters').max(100),
  code: z.string().min(2, 'Warehouse code must be at least 2 characters').max(50).toUpperCase(),
  address: z.string().max(255).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const updateWarehouseSchema = createWarehouseSchema.partial();

export const warehouseQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  search: z.string().optional(),
  isActive: z.string().optional().transform((val) => (val !== undefined ? val === 'true' : undefined)),
});
