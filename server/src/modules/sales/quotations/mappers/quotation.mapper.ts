import { QuotationResponseDto } from '../dto/quotation.dto';

export class QuotationMapper {
  static toResponseDto(entity: any): QuotationResponseDto {
    return {
      id: entity.id,
      quotationNumber: entity.quotationNumber,
      customerId: entity.customerId,
      status: entity.status,
      totalAmount: entity.totalAmount,
      validUntil: entity.validUntil ?? null,
      notes: entity.notes ?? null,
      createdById: entity.createdById ?? null,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: any[]): QuotationResponseDto[] {
    return entities.map((entity) => this.toResponseDto(entity));
  }
}
