import { WarehouseEntity } from '../../../../database/schema';
import { WarehouseResponseDto } from '../dto/warehouse.dto';

export class WarehouseMapper {
  static toResponseDto(entity: WarehouseEntity): WarehouseResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      code: entity.code,
      name: entity.name,
      address: entity.address ?? null,
      city: entity.city ?? null,
      state: entity.state ?? null,
      country: entity.country ?? null,
      postalCode: entity.postalCode ?? null,
      isDefault: entity.isDefault,
      isActive: entity.isActive,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: WarehouseEntity[]): WarehouseResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }
}
