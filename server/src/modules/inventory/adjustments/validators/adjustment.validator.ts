import { z } from 'zod';

export const adjustmentIdParamSchema = z.object({
  id: z.string().uuid('Invalid adjustment ID'),
});

export const adjustmentItemInputSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
  quantityAdjusted: z.number().refine((val) => val !== 0, {
    message: 'Quantity adjusted cannot be 0 (must be positive for additions or negative for deductions)',
  }),
});

export const createAdjustmentSchema = z.object({
  warehouseId: z.string().uuid('Invalid warehouse ID'),
  reason: z.enum(['DAMAGED', 'EXPIRED', 'COUNT_DISCREPANCY', 'WRITE_OFF', 'OTHER']).default('COUNT_DISCREPANCY'),
  adjustmentDate: z.string().optional().transform((val) => (val ? new Date(val) : new Date())),
  notes: z.string().max(500).optional(),
  items: z.array(adjustmentItemInputSchema).min(1, 'Adjustment must contain at least 1 item'),
});

export const updateAdjustmentSchema = z.object({
  reason: z.enum(['DAMAGED', 'EXPIRED', 'COUNT_DISCREPANCY', 'WRITE_OFF', 'OTHER']).optional(),
  notes: z.string().max(500).optional(),
  items: z.array(adjustmentItemInputSchema).min(1).optional(),
});

export const adjustmentQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  status: z.enum(['DRAFT', 'APPLIED', 'CANCELLED']).optional(),
  reason: z.enum(['DAMAGED', 'EXPIRED', 'COUNT_DISCREPANCY', 'WRITE_OFF', 'OTHER']).optional(),
  warehouseId: z.string().uuid().optional(),
  search: z.string().optional(),
});
