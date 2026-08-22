import { ContactEntity } from '../../../../database/schema/contacts';
import { ContactResponseDto } from '../dto/contact.dto';

export class ContactMapper {
  static toDto(entity: ContactEntity): ContactResponseDto {
    return {
      id: entity.id,
      organizationId: entity.organizationId,
      customerId: entity.customerId,
      name: entity.name,
      email: entity.email,
      phone: entity.phone,
      roleTitle: entity.roleTitle,
      department: entity.department,
      isPrimary: entity.isPrimary,
      notes: entity.notes,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
