import { CustomerEntity } from '../../../../database/schema/customers';
import { CRMCustomerResponseDto } from '../dto/customer.dto';

export class CRMCustomerMapper {
  static toDto(entity: CustomerEntity): CRMCustomerResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      customerCode: entity.customerCode,
      name: entity.name,
      email: entity.email,
      phone: entity.phone,
      address: entity.address,
      city: entity.city,
      state: entity.state,
      country: entity.country,
      postalCode: entity.postalCode,
      taxNumber: entity.taxNumber,
      status: entity.status as any,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
