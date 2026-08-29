import { z } from 'zod';

export const purchaseOrderItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price must be 0 or greater'),
  taxRate: z.number().nonnegative('Tax rate must be 0 or greater').max(100).default(0),
  discount: z.number().nonnegative('Discount must be 0 or greater').default(0),
  orderIndex: z.number().int().nonnegative().optional(),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().uuid('Valid supplier ID is required'),
  purchaseRequestId: z.string().uuid('Invalid purchase request ID format').optional().nullable(),
  orderDate: z.string().datetime().optional().nullable(),
  expectedDelivery: z.string().datetime().optional().nullable(),
  deliveryAddress: z.string().max(500).optional().nullable(),
  currency: z.string().length(3).default('USD'),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
  items: z.array(purchaseOrderItemSchema).min(1, 'Purchase order must contain at least one line item'),
});

export const updatePurchaseOrderSchema = z.object({
  supplierId: z.string().uuid('Valid supplier ID is required').optional(),
  expectedDelivery: z.string().datetime().optional().nullable(),
  deliveryAddress: z.string().max(500).optional().nullable(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(2000).optional().nullable(),
  terms: z.string().max(2000).optional().nullable(),
  items: z.array(purchaseOrderItemSchema).min(1).optional(),
});

export const updatePurchaseOrderStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'ACKNOWLEDGED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED']),
});

export const purchaseOrderQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? Math.max(1, parseInt(val, 10)) : 1)),
  limit: z.string().optional().transform((val) => (val ? Math.max(1, Math.min(100, parseInt(val, 10))) : 10)),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'SENT', 'ACKNOWLEDGED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED']).optional(),
  supplierId: z.string().uuid().optional(),
  purchaseRequestId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const purchaseOrderIdParamSchema = z.object({
  id: z.string().uuid('Invalid Purchase Order ID format (must be a valid UUID)'),
});
