import { z } from 'zod';

export const createQuotationSchema = z.object({
  customerId: z.string().uuid('Invalid customer ID'),
  validUntil: z.string().datetime().optional(),
  notes: z.string().optional(),
  status: z.enum(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED']).default('DRAFT'),
  totalAmount: z.number().min(0, 'Total amount must be non-negative').default(0),
});

export const updateQuotationSchema = createQuotationSchema.partial();

export const quotationQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED']).optional(),
  customerId: z.string().uuid().optional(),
});
