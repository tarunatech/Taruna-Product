import { z } from 'zod';
import {
  createAdjustmentSchema,
  updateAdjustmentSchema,
  adjustmentQuerySchema,
  adjustmentItemInputSchema,
} from '../validators/adjustment.validator';
import { WarehouseResponseDto } from '../../warehouses/dto/warehouse.dto';
import { ProductResponseDto } from '../../products/dto/product.dto';

export type CreateAdjustmentDto = z.infer<typeof createAdjustmentSchema>;
export type UpdateAdjustmentDto = z.infer<typeof updateAdjustmentSchema>;
export type AdjustmentQueryDto = z.infer<typeof adjustmentQuerySchema>;
export type AdjustmentItemInputDto = z.infer<typeof adjustmentItemInputSchema>;

export interface AdjustmentItemResponseDto {
  id: string;
  adjustmentId: string;
  productId: string;
  product?: ProductResponseDto | null;
  quantityBefore: number;
  quantityAdjusted: number;
  quantityAfter: number;
  orderIndex: number;
  createdAt: Date;
}

export interface AdjustmentResponseDto {
  id: string;
  organizationId: string;
  adjustmentNumber: string;
  warehouseId: string;
  warehouse?: WarehouseResponseDto | null;
  status: string;
  reason: string;
  adjustmentDate: Date;
  notes: string | null;
  createdById: string | null;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  items?: AdjustmentItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}
