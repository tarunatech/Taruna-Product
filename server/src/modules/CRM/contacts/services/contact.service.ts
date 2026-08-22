import { ContactRepository } from '../repositories/contact.repository';
import { ContactMapper } from '../mappers/contact.mapper';
import { CreateContactDto, UpdateContactDto, ContactResponseDto } from '../dto/contact.dto';
import { ContactFilterQuery } from '../types/contact.types';
import { NotFoundError } from '../../../../common/errors/HttpErrors';

export class ContactService {
  constructor(private repository: ContactRepository = new ContactRepository()) {}

  async getAll(
    organizationId: string,
    query: ContactFilterQuery
  ): Promise<{ data: ContactResponseDto[]; total: number; page: number; limit: number }> {
    const { data, total, page, limit } = await this.repository.findAll(organizationId, query);
    return {
      data: data.map(ContactMapper.toDto),
      total,
      page,
      limit,
    };
  }

  async getById(organizationId: string, id: string): Promise<ContactResponseDto> {
    const contact = await this.repository.findById(organizationId, id);
    if (!contact) {
      throw new NotFoundError(`Contact with ID '${id}' not found`);
    }
    return ContactMapper.toDto(contact);
  }

  async create(organizationId: string, dto: CreateContactDto): Promise<ContactResponseDto> {
    const created = await this.repository.create({
      organizationId,
      customerId: dto.customerId,
      name: dto.name,
      email: dto.email,
      phone: dto.phone,
      roleTitle: dto.roleTitle,
      department: dto.department,
      isPrimary: dto.isPrimary ?? false,
      notes: dto.notes,
    });

    return ContactMapper.toDto(created);
  }

  async update(organizationId: string, id: string, dto: UpdateContactDto): Promise<ContactResponseDto> {
    await this.getById(organizationId, id);

    const updated = await this.repository.update(organizationId, id, dto);
    if (!updated) {
      throw new NotFoundError(`Contact with ID '${id}' not found`);
    }
    return ContactMapper.toDto(updated);
  }

  async delete(organizationId: string, id: string): Promise<void> {
    await this.getById(organizationId, id);
    await this.repository.delete(organizationId, id);
  }
}
