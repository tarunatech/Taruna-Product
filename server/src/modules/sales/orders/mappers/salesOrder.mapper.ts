import { SalesOrderResponseDto } from '../dto/salesOrder.dto';

export class SalesOrderMapper {
  static toResponseDto(entity: any): SalesOrderResponseDto {
    return {
      id: entity.id,
      orderNumber: entity.orderNumber,
      customerId: entity.customerId,
      quotationId: entity.quotationId ?? null,
      status: entity.status,
      totalAmount: entity.totalAmount,
      deliveryDate: entity.deliveryDate ?? null,
      notes: entity.notes ?? null,
      createdById: entity.createdById ?? null,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: any[]): SalesOrderResponseDto[] {
    return entities.map((entity) => this.toResponseDto(entity));
  }
}
