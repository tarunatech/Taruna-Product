import { StockTransferEntity } from '../../../../database/schema';
import { TransferResponseDto, TransferItemResponseDto } from '../dto/transfer.dto';
import { StockTransferWithDetails, StockTransferItemWithProduct } from '../types/transfer.types';
import { WarehouseMapper } from '../../warehouses/mappers/warehouse.mapper';
import { ProductMapper } from '../../products/mappers/product.mapper';

export class TransferMapper {
  static toItemResponseDto(item: StockTransferItemWithProduct): TransferItemResponseDto {
    return {
      id: item.id,
      transferId: item.transferId,
      productId: item.productId,
      product: item.product ? ProductMapper.toResponseDto(item.product) : null,
      quantity: item.quantity,
      orderIndex: item.orderIndex,
      createdAt: item.createdAt,
    };
  }

  static toResponseDto(entity: StockTransferEntity | StockTransferWithDetails): TransferResponseDto {
    const withDetails = entity as StockTransferWithDetails;
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      transferNumber: entity.transferNumber,
      sourceWarehouseId: entity.sourceWarehouseId,
      sourceWarehouse: withDetails.sourceWarehouse
        ? WarehouseMapper.toResponseDto(withDetails.sourceWarehouse)
        : null,
      destinationWarehouseId: entity.destinationWarehouseId,
      destinationWarehouse: withDetails.destinationWarehouse
        ? WarehouseMapper.toResponseDto(withDetails.destinationWarehouse)
        : null,
      status: entity.status,
      transferDate: entity.transferDate,
      receivedDate: entity.receivedDate ?? null,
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

  static toResponseDtoList(entities: (StockTransferEntity | StockTransferWithDetails)[]): TransferResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }
}
