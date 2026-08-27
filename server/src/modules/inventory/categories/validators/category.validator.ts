import { z } from 'zod';

export const categoryIdParamSchema = z.object({
  id: z.string().uuid('Invalid category ID'),
});

export const createCategorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters').max(100),
  code: z.string().min(2, 'Category code must be at least 2 characters').max(50).toUpperCase(),
  description: z.string().max(255).optional(),
  parentId: z.string().uuid('Invalid parent category ID').optional().nullable(),
});

export const updateCategorySchema = createCategorySchema.partial();

export const categoryQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  search: z.string().optional(),
  parentId: z.string().uuid().optional().nullable(),
});
