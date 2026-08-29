import { StockEntity, ProductEntity, WarehouseEntity } from '../../../../database/schema';

export interface StockWithDetails extends StockEntity {
  product?: ProductEntity | null;
  warehouse?: WarehouseEntity | null;
  isLowStock?: boolean;
}
