import {
  StockTransferEntity,
  StockTransferItemEntity,
  WarehouseEntity,
  ProductEntity,
  UserEntity,
} from '../../../../database/schema';

export interface StockTransferItemWithProduct extends StockTransferItemEntity {
  product?: ProductEntity | null;
}

export interface StockTransferWithDetails extends StockTransferEntity {
  sourceWarehouse?: WarehouseEntity | null;
  destinationWarehouse?: WarehouseEntity | null;
  createdBy?: Partial<UserEntity> | null;
  items?: StockTransferItemWithProduct[];
}
