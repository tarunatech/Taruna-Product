import { z } from 'zod';
import { stockQuerySchema } from '../validators/stock.validator';
import { ProductResponseDto } from '../../products/dto/product.dto';
import { WarehouseResponseDto } from '../../warehouses/dto/warehouse.dto';

export type StockQueryDto = z.infer<typeof stockQuerySchema>;

export interface StockResponseDto {
  id: string;
  organizationId: string;
  productId: string;
  product?: ProductResponseDto | null;
  warehouseId: string;
  warehouse?: WarehouseResponseDto | null;
  quantityOnHand: number;
  quantityReserved: number;
  quantityAvailable: number;
  isLowStock: boolean;
  createdAt: Date;
  updatedAt: Date;
}
