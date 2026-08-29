import { z } from 'zod';

export const quotationIdParamSchema = z.object({
  id: z.string().uuid('Invalid quotation ID'),
});

export const quotationItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(255),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0')
    .default(1),
  unitPrice: z
    .number({ invalid_type_error: 'Unit price must be a number' })
    .min(0, 'Unit price must be non-negative')
    .default(0),
  taxRate: z
    .number({ invalid_type_error: 'Tax rate must be a number' })
    .min(0, 'Tax rate must be non-negative')
    .max(100, 'Tax rate cannot exceed 100%')
    .default(0),
  discount: z
    .number({ invalid_type_error: 'Discount must be a number' })
    .min(0, 'Discount must be non-negative')
    .default(0),
});

export const createQuotationSchema = z.object({
  customerId: z.string().uuid('Invalid customer ID'),
  quotationNumber: z.string().min(1).max(50).optional(),
  issueDate: z.string().datetime().optional(),
  validUntil: z.string().datetime().optional().nullable(),
  currency: z.string().min(3).max(5).default('USD'),
  notes: z.string().max(1000).optional().nullable(),
  terms: z.string().max(1000).optional().nullable(),
  items: z
    .array(quotationItemSchema)
    .min(1, 'At least one line item is required in a quotation'),
});

export const updateQuotationSchema = z.object({
  customerId: z.string().uuid('Invalid customer ID').optional(),
  issueDate: z.string().datetime().optional(),
  validUntil: z.string().datetime().optional().nullable(),
  currency: z.string().min(3).max(5).optional(),
  notes: z.string().max(1000).optional().nullable(),
  terms: z.string().max(1000).optional().nullable(),
  items: z
    .array(quotationItemSchema)
    .min(1, 'At least one line item is required if items are updated')
    .optional(),
});

export const updateQuotationStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED']),
});

export const quotationQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 10)),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED']).optional(),
  customerId: z.string().uuid().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});
