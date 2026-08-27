import {
  StockAdjustmentEntity,
  StockAdjustmentItemEntity,
  WarehouseEntity,
  ProductEntity,
  UserEntity,
} from '../../../../database/schema';

export interface StockAdjustmentItemWithProduct extends StockAdjustmentItemEntity {
  product?: ProductEntity | null;
}

export interface StockAdjustmentWithDetails extends StockAdjustmentEntity {
  warehouse?: WarehouseEntity | null;
  createdBy?: Partial<UserEntity> | null;
  items?: StockAdjustmentItemWithProduct[];
}
