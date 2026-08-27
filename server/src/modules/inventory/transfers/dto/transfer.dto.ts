import { z } from 'zod';
import {
  createTransferSchema,
  updateTransferSchema,
  transferQuerySchema,
  transferItemInputSchema,
} from '../validators/transfer.validator';
import { WarehouseResponseDto } from '../../warehouses/dto/warehouse.dto';
import { ProductResponseDto } from '../../products/dto/product.dto';

export type CreateTransferDto = z.infer<typeof createTransferSchema>;
export type UpdateTransferDto = z.infer<typeof updateTransferSchema>;
export type TransferQueryDto = z.infer<typeof transferQuerySchema>;
export type TransferItemInputDto = z.infer<typeof transferItemInputSchema>;

export interface TransferItemResponseDto {
  id: string;
  transferId: string;
  productId: string;
  product?: ProductResponseDto | null;
  quantity: number;
  orderIndex: number;
  createdAt: Date;
}

export interface TransferResponseDto {
  id: string;
  organizationId: string;
  transferNumber: string;
  sourceWarehouseId: string;
  sourceWarehouse?: WarehouseResponseDto | null;
  destinationWarehouseId: string;
  destinationWarehouse?: WarehouseResponseDto | null;
  status: string;
  transferDate: Date;
  receivedDate: Date | null;
  notes: string | null;
  createdById: string | null;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  items?: TransferItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}
