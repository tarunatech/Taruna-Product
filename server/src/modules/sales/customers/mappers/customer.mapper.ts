import { CustomerEntity } from '../../../../database/schema/customers';
import { CustomerResponseDto } from '../dto/customer.dto';

export class CustomerMapper {
  static toResponseDto(entity: CustomerEntity): CustomerResponseDto {
    return {
      id:             entity.id,
      organizationId: entity.organizationId ?? null,
      customerCode:   entity.customerCode,
      name:           entity.name,
      email:          entity.email,
      phone:          entity.phone ?? null,
      address:        entity.address ?? null,
      city:           entity.city ?? null,
      state:          entity.state ?? null,
      country:        entity.country ?? null,
      postalCode:     entity.postalCode ?? null,
      taxNumber:      entity.taxNumber ?? null,
      status:         entity.status,
      createdAt:      entity.createdAt,
      updatedAt:      entity.updatedAt,
    };
  }

  static toResponseDtoList(entities: CustomerEntity[]): CustomerResponseDto[] {
    return entities.map((e) => this.toResponseDto(e));
  }
}
