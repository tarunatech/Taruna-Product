import { CRMCustomerRepository } from '../repositories/customer.repository';
import { CRMCustomerMapper } from '../mappers/customer.mapper';
import { CreateCRMCustomerDto, UpdateCRMCustomerDto, CRMCustomerResponseDto } from '../dto/customer.dto';
import { CRMCustomerFilterQuery } from '../types/customer.types';
import { NotFoundError, ConflictError } from '../../../../common/errors/HttpErrors';

export class CRMCustomerService {
  constructor(private repository: CRMCustomerRepository = new CRMCustomerRepository()) {}

  async getAll(
    organizationId: string,
    query: CRMCustomerFilterQuery
  ): Promise<{ data: CRMCustomerResponseDto[]; total: number; page: number; limit: number }> {
    const { data, total, page, limit } = await this.repository.findAll(organizationId, query);
    return {
      data: data.map(CRMCustomerMapper.toDto),
      total,
      page,
      limit,
    };
  }

  async getById(organizationId: string, id: string): Promise<CRMCustomerResponseDto> {
    const cust = await this.repository.findById(organizationId, id);
    if (!cust) {
      throw new NotFoundError(`Customer with ID '${id}' not found`);
    }
    return CRMCustomerMapper.toDto(cust);
  }

  async create(organizationId: string, dto: CreateCRMCustomerDto): Promise<CRMCustomerResponseDto> {
    const existing = await this.repository.findByEmail(organizationId, dto.email);
    if (existing) {
      throw new ConflictError(`Customer with email '${dto.email}' already exists in this organization`);
    }

    const count = await this.repository.countByOrganization(organizationId);
    const customerCode = dto.customerCode || `CUST-CRM-${(count + 1).toString().padStart(5, '0')}`;

    const created = await this.repository.create({
      organizationId,
      customerCode,
      name: dto.name,
      email: dto.email,
      phone: dto.phone,
      address: dto.address,
      city: dto.city,
      state: dto.state,
      country: dto.country,
      postalCode: dto.postalCode,
      taxNumber: dto.taxNumber,
      status: dto.status || 'ACTIVE',
    });

    return CRMCustomerMapper.toDto(created);
  }

  async update(organizationId: string, id: string, dto: UpdateCRMCustomerDto): Promise<CRMCustomerResponseDto> {
    await this.getById(organizationId, id);

    if (dto.email) {
      const existing = await this.repository.findByEmail(organizationId, dto.email);
      if (existing && existing.id !== id) {
        throw new ConflictError(`Customer with email '${dto.email}' already exists in this organization`);
      }
    }

    const updated = await this.repository.update(organizationId, id, dto);
    if (!updated) {
      throw new NotFoundError(`Customer with ID '${id}' not found`);
    }
    return CRMCustomerMapper.toDto(updated);
  }

  async delete(organizationId: string, id: string): Promise<void> {
    await this.getById(organizationId, id);
    await this.repository.delete(organizationId, id);
  }
}
