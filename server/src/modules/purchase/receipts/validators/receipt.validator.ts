import { z } from 'zod';

export const receiptItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantityOrdered: z.number().nonnegative('Quantity ordered must be 0 or greater').default(0),
  quantityReceived: z.number().positive('Quantity received must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price must be 0 or greater'),
  orderIndex: z.number().int().nonnegative().optional(),
});

export const createReceiptSchema = z.object({
  supplierId: z.string().uuid('Valid supplier ID is required'),
  purchaseOrderId: z.string().uuid('Invalid purchase order ID format').optional().nullable(),
  receiptDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).default('USD'),
  notes: z.string().max(2000).optional().nullable(),
  items: z.array(receiptItemSchema).min(1, 'Receipt must contain at least one line item'),
});

export const updateReceiptSchema = z.object({
  supplierId: z.string().uuid('Valid supplier ID is required').optional(),
  receiptDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(2000).optional().nullable(),
  items: z.array(receiptItemSchema).min(1).optional(),
});

export const updateReceiptStatusSchema = z.object({
  status: z.enum(['DRAFT', 'CONFIRMED', 'CANCELLED']),
});

export const receiptQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? Math.max(1, parseInt(val, 10)) : 1)),
  limit: z.string().optional().transform((val) => (val ? Math.max(1, Math.min(100, parseInt(val, 10))) : 10)),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'CONFIRMED', 'CANCELLED']).optional(),
  supplierId: z.string().uuid().optional(),
  purchaseOrderId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const receiptIdParamSchema = z.object({
  id: z.string().uuid('Invalid Receipt ID format (must be a valid UUID)'),
});
