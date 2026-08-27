import { z } from 'zod';

export const transferIdParamSchema = z.object({
  id: z.string().uuid('Invalid transfer ID'),
});

export const transferItemInputSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
  quantity: z.number().positive('Transfer quantity must be greater than 0'),
});

export const createTransferSchema = z.object({
  sourceWarehouseId: z.string().uuid('Invalid source warehouse ID'),
  destinationWarehouseId: z.string().uuid('Invalid destination warehouse ID'),
  transferDate: z.string().optional().transform((val) => (val ? new Date(val) : new Date())),
  notes: z.string().max(500).optional(),
  items: z.array(transferItemInputSchema).min(1, 'Transfer must contain at least 1 item'),
});

export const updateTransferSchema = z.object({
  notes: z.string().max(500).optional(),
  items: z.array(transferItemInputSchema).min(1).optional(),
});

export const transferQuerySchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  limit: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
  status: z.enum(['DRAFT', 'PENDING', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED']).optional(),
  sourceWarehouseId: z.string().uuid().optional(),
  destinationWarehouseId: z.string().uuid().optional(),
  search: z.string().optional(),
});
