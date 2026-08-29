import { z } from 'zod';

export const invoiceItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price must be 0 or greater'),
  taxRate: z.number().nonnegative('Tax rate must be 0 or greater').max(100).default(0),
  discount: z.number().nonnegative('Discount must be 0 or greater').default(0),
  orderIndex: z.number().int().nonnegative().optional(),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().uuid('Valid customer ID is required'),
  salesOrderId: z.string().uuid('Invalid sales order ID format').optional().nullable(),
  issueDate: z.string().datetime().optional().nullable(),
  dueDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).default('USD'),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
  items: z.array(invoiceItemSchema).min(1, 'Invoice must contain at least one line item'),
});

export const createFromSalesOrderSchema = z.object({
  salesOrderId: z.string().uuid('Valid sales order ID is required'),
  dueDate: z.string().datetime().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
});

export const updateInvoiceSchema = z.object({
  customerId: z.string().uuid('Valid customer ID is required').optional(),
  dueDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
  items: z
    .array(invoiceItemSchema)
    .min(1, 'Invoice must contain at least one line item')
    .optional(),
});

export const updateInvoiceStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED']),
});

export const recordPaymentSchema = z.object({
  amountPaid: z.number().positive('Payment amount must be greater than 0'),
  paymentDate: z.string().datetime().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const invoiceQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? Math.max(1, parseInt(val, 10)) : 1)),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? Math.max(1, Math.min(100, parseInt(val, 10))) : 10)),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED']).optional(),
  customerId: z.string().uuid().optional(),
  salesOrderId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  overdue: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
});

export const invoiceIdParamSchema = z.object({
  id: z.string().uuid('Invalid Invoice ID format (must be a valid UUID)'),
});
