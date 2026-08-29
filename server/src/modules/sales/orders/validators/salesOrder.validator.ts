import { z } from 'zod';

export const salesOrderItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price must be 0 or greater'),
  taxRate: z.number().nonnegative('Tax rate must be 0 or greater').max(100).default(0),
  discount: z.number().nonnegative('Discount must be 0 or greater').default(0),
  orderIndex: z.number().int().nonnegative().optional(),
});

export const createSalesOrderSchema = z.object({
  customerId: z.string().uuid('Valid customer ID is required'),
  quotationId: z.string().uuid('Invalid quotation ID format').optional().nullable(),
  orderDate: z.string().datetime().optional().nullable(),
  deliveryDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).default('USD'),
  shippingAddress: z.string().max(500).optional().nullable(),
  billingAddress: z.string().max(500).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
  items: z.array(salesOrderItemSchema).min(1, 'Sales order must contain at least one line item'),
});

export const createFromQuotationSchema = z.object({
  quotationId: z.string().uuid('Valid accepted quotation ID is required'),
  deliveryDate: z.string().datetime().optional().nullable(),
  shippingAddress: z.string().max(500).optional().nullable(),
  billingAddress: z.string().max(500).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
});

export const updateSalesOrderSchema = z.object({
  customerId: z.string().uuid('Valid customer ID is required').optional(),
  deliveryDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).optional(),
  shippingAddress: z.string().max(500).optional().nullable(),
  billingAddress: z.string().max(500).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
  items: z.array(salesOrderItemSchema).min(1, 'Sales order must contain at least one line item').optional(),
});

export const updateSalesOrderStatusSchema = z.object({
  status: z.enum([
    'DRAFT',
    'CONFIRMED',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ]),
});

export const salesOrderQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? Math.max(1, parseInt(val, 10)) : 1)),
  limit: z.string().optional().transform((val) => (val ? Math.max(1, Math.min(100, parseInt(val, 10))) : 10)),
  search: z.string().optional(),
  status: z.enum([
    'DRAFT',
    'CONFIRMED',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
  ]).optional(),
  customerId: z.string().uuid().optional(),
  quotationId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const salesOrderIdParamSchema = z.object({
  id: z.string().uuid('Invalid Sales Order ID format (must be a valid UUID)'),
});
