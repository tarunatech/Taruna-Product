import { SupplierEntity } from '../../../../database/schema';
import { SupplierResponseDto } from '../dto/supplier.dto';

export class SupplierMapper {
  static toResponseDto(entity: SupplierEntity): SupplierResponseDto {
    return {
      id:             entity.id,
      organizationId: entity.organizationId,
      supplierCode:   entity.supplierCode,
      name:           entity.name,
      email:          entity.email,
      phone:          entity.phone ?? null,
      address:        entity.address ?? null,
      city:           entity.city ?? null,
      state:          entity.state ?? null,
      country:        entity.country ?? null,
      postalCode:     entity.postalCode ?? null,
      taxNumber:      entity.taxNumber ?? null,
      bankDetails:    entity.bankDetails ?? null,
      status:         entity.status,
      createdAt:      entity.createdAt,
      updatedAt:      entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: SupplierEntity[]): SupplierResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }
}
