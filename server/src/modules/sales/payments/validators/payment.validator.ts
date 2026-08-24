import { z } from 'zod';

export const createPaymentSchema = z.object({
  invoiceId: z.string().uuid('Valid invoice ID is required'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'ONLINE', 'UPI'], {
    errorMap: () => ({
      message: 'Payment method must be one of: CASH, BANK_TRANSFER, CHEQUE, ONLINE, UPI',
    }),
  }),
  amount: z.number().positive('Payment amount must be greater than 0'),
  currency: z.string().length(3).default('USD'),
  paymentDate: z.string().datetime().optional().nullable(),
  reference: z.string().max(500).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const updatePaymentStatusSchema = z.object({
  status: z.enum(['REFUNDED', 'VOIDED'], {
    errorMap: () => ({
      message: 'Status must be either REFUNDED or VOIDED',
    }),
  }),
  notes: z.string().max(1000).optional().nullable(),
});

export const paymentQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? Math.max(1, parseInt(val, 10)) : 1)),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? Math.max(1, Math.min(100, parseInt(val, 10))) : 10)),
  search: z.string().optional(),
  invoiceId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  paymentMethod: z
    .enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'ONLINE', 'UPI'])
    .optional(),
  status: z.enum(['COMPLETED', 'FAILED', 'REFUNDED', 'VOIDED']).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const paymentIdParamSchema = z.object({
  id: z.string().uuid('Invalid Payment ID format (must be a valid UUID)'),
});

export const invoiceIdParamSchema = z.object({
  invoiceId: z.string().uuid('Invalid Invoice ID format (must be a valid UUID)'),
});
