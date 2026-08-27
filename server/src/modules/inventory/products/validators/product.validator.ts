import { z } from 'zod';

export const productIdParamSchema = z.object({
  id: z.string().uuid('Invalid product ID'),
});

export const createProductSchema = z.object({
  sku: z.string().min(2, 'SKU must be at least 2 characters').max(50).toUpperCase(),
  name: z.string().min(2, 'Product name must be at least 2 characters').max(150),
  description: z.string().max(1000).optional(),
  categoryId: z.string().uuid('Invalid category ID').optional().nullable(),
  unitOfMeasure: z.string().min(1).max(20).default('PCS'),
  costPrice: z.number().min(0, 'Cost price cannot be negative').default(0),
  sellingPrice: z.number().min(0, 'Selling price cannot be negative').default(0),
  currency: z.string().length(3, 'Currency must be a 3-letter ISO code').default('USD'),
  taxRate: z.number().min(0).max(100).default(0),
  reorderLevel: z.number().min(0).default(0),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).default('ACTIVE'),
  initialStock: z
    .object({
      warehouseId: z.string().uuid('Invalid warehouse ID').optional(),
      quantity: z.number().min(0, 'Initial quantity cannot be negative'),
    })
    .optional(),
});

export const updateProductSchema = createProductSchema.omit({ initialStock: true }).partial();

export const productQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  search: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
});
