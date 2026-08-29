import { z } from 'zod';

export const supplierBillItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price must be 0 or greater'),
  taxRate: z.number().nonnegative('Tax rate must be 0 or greater').max(100).default(0),
  discount: z.number().nonnegative('Discount must be 0 or greater').default(0),
  orderIndex: z.number().int().nonnegative().optional(),
});

export const createSupplierBillSchema = z.object({
  supplierId: z.string().uuid('Valid supplier ID is required'),
  purchaseOrderId: z.string().uuid('Invalid purchase order ID format').optional().nullable(),
  billDate: z.string().datetime().optional().nullable(),
  dueDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).default('USD'),
  notes: z.string().max(2000).optional().nullable(),
  items: z.array(supplierBillItemSchema).min(1, 'Supplier bill must contain at least one line item'),
});

export const updateSupplierBillSchema = z.object({
  supplierId: z.string().uuid('Valid supplier ID is required').optional(),
  dueDate: z.string().datetime().optional().nullable(),
  currency: z.string().length(3).optional(),
  notes: z.string().max(2000).optional().nullable(),
  items: z.array(supplierBillItemSchema).min(1).optional(),
});

export const updateSupplierBillStatusSchema = z.object({
  status: z.enum(['DRAFT', 'RECEIVED', 'PAID', 'OVERDUE', 'CANCELLED']),
});

export const recordBillPaymentSchema = z.object({
  amountPaid: z.number().positive('Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'ONLINE', 'UPI']),
  paymentReference: z.string().max(100).optional(),
});

export const supplierBillQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? Math.max(1, parseInt(val, 10)) : 1)),
  limit: z.string().optional().transform((val) => (val ? Math.max(1, Math.min(100, parseInt(val, 10))) : 10)),
  search: z.string().optional(),
  status: z.enum(['DRAFT', 'RECEIVED', 'PAID', 'OVERDUE', 'CANCELLED']).optional(),
  supplierId: z.string().uuid().optional(),
  purchaseOrderId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const supplierBillIdParamSchema = z.object({
  id: z.string().uuid('Invalid Supplier Bill ID format (must be a valid UUID)'),
});
