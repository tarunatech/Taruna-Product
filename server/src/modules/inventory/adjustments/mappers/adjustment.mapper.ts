import { StockAdjustmentEntity } from '../../../../database/schema';
import { AdjustmentResponseDto, AdjustmentItemResponseDto } from '../dto/adjustment.dto';
import { StockAdjustmentWithDetails, StockAdjustmentItemWithProduct } from '../types/adjustment.types';
import { WarehouseMapper } from '../../warehouses/mappers/warehouse.mapper';
import { ProductMapper } from '../../products/mappers/product.mapper';

export class AdjustmentMapper {
  static toItemResponseDto(item: StockAdjustmentItemWithProduct): AdjustmentItemResponseDto {
    return {
      id: item.id,
      adjustmentId: item.adjustmentId,
      productId: item.productId,
      product: item.product ? ProductMapper.toResponseDto(item.product) : null,
      quantityBefore: item.quantityBefore,
      quantityAdjusted: item.quantityAdjusted,
      quantityAfter: item.quantityAfter,
      orderIndex: item.orderIndex,
      createdAt: item.createdAt,
    };
  }

  static toResponseDto(entity: StockAdjustmentEntity | StockAdjustmentWithDetails): AdjustmentResponseDto {
    const withDetails = entity as StockAdjustmentWithDetails;
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      adjustmentNumber: entity.adjustmentNumber,
      warehouseId: entity.warehouseId,
      warehouse: withDetails.warehouse
        ? WarehouseMapper.toResponseDto(withDetails.warehouse)
        : null,
      status: entity.status,
      reason: entity.reason,
      adjustmentDate: entity.adjustmentDate,
      notes: entity.notes ?? null,
      createdById: entity.createdById ?? null,
      createdBy: withDetails.createdBy
        ? {
            id: withDetails.createdBy.id!,
            firstName: withDetails.createdBy.firstName!,
            lastName: withDetails.createdBy.lastName!,
            email: withDetails.createdBy.email!,
          }
        : null,
      items: withDetails.items ? withDetails.items.map((i) => this.toItemResponseDto(i)) : [],
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: (StockAdjustmentEntity | StockAdjustmentWithDetails)[]): AdjustmentResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }
}
