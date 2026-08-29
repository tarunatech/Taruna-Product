import { ProductEntity, CategoryEntity, WarehouseEntity } from '../../../../database/schema';

export interface ProductWithDetails extends ProductEntity {
  category?: CategoryEntity | null;
  stockSummary?: {
    totalOnHand: number;
    totalReserved: number;
    totalAvailable: number;
  };
}
