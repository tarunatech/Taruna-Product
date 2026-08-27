import { StockEntity } from '../../../../database/schema';
import { StockResponseDto } from '../dto/stock.dto';
import { StockWithDetails } from '../types/stock.types';
import { ProductMapper } from '../../products/mappers/product.mapper';
import { WarehouseMapper } from '../../warehouses/mappers/warehouse.mapper';

export class StockMapper {
  static toResponseDto(entity: StockEntity | StockWithDetails): StockResponseDto {
    const withDetails = entity as StockWithDetails;
    const isLowStock =
      withDetails.isLowStock !== undefined
        ? withDetails.isLowStock
        : withDetails.product
        ? entity.quantityOnHand <= withDetails.product.reorderLevel
        : false;

    return {
      id: entity.id,
      organizationId: entity.organizationId,
      productId: entity.productId,
      product: withDetails.product ? ProductMapper.toResponseDto(withDetails.product) : null,
      warehouseId: entity.warehouseId,
      warehouse: withDetails.warehouse ? WarehouseMapper.toResponseDto(withDetails.warehouse) : null,
      quantityOnHand: entity.quantityOnHand,
      quantityReserved: entity.quantityReserved,
      quantityAvailable: entity.quantityAvailable,
      isLowStock,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: (StockEntity | StockWithDetails)[]): StockResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }
}
