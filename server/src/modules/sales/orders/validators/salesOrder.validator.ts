import { z } from 'zod';

export const createSalesOrderSchema = z.object({
  customerId: z.string().uuid('Invalid customer ID'),
  quotationId: z.string().uuid('Invalid quotation ID').optional(),
  deliveryDate: z.string().datetime().optional(),
  notes: z.string().optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']).default('PENDING'),
  totalAmount: z.number().min(0, 'Total amount must be non-negative').default(0),
});

export const updateSalesOrderSchema = createSalesOrderSchema.partial();

export const salesOrderQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  search: z.string().optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']).optional(),
  customerId: z.string().uuid().optional(),
});
