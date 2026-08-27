import { z } from 'zod';

export const stockQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  productId: z.string().uuid().optional(),
  warehouseId: z.string().uuid().optional(),
  search: z.string().optional(),
  lowStockOnly: z.string().optional().transform((val) => (val !== undefined ? val === 'true' : undefined)),
});

export const productIdParamSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
});

export const warehouseIdParamSchema = z.object({
  warehouseId: z.string().uuid('Invalid warehouse ID'),
});
