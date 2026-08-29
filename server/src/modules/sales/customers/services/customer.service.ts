import { CustomerRepository } from '../repositories/customer.repository';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  CustomerQueryDto,
  CustomerResponseDto,
} from '../dto/customer.dto';
import { CustomerMapper } from '../mappers/customer.mapper';
import { NotFoundError, ConflictError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class CustomerService {
  constructor(private repo: CustomerRepository = new CustomerRepository()) {}

  // ─── List with pagination & filters ────────────────────────────────────────
  async getAll(
    organizationId: string,
    query: CustomerQueryDto
  ): Promise<PaginatedResult<CustomerResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: CustomerMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── Get single customer ────────────────────────────────────────────────────
  async getById(organizationId: string, id: string): Promise<CustomerResponseDto> {
    const item = await this.repo.findById(organizationId, id);
    if (!item) {
      throw new NotFoundError(`Customer with ID ${id} not found`);
    }
    return CustomerMapper.toResponseDto(item);
  }

  // ─── Create ─────────────────────────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreateCustomerDto
  ): Promise<CustomerResponseDto> {
    // Guard: email must be unique within this organization
    const existingEmail = await this.repo.findByEmail(organizationId, data.email);
    if (existingEmail) {
      throw new ConflictError(`A customer with email "${data.email}" already exists`);
    }

    // Guard: customer code must be unique within this organization
    const existingCode = await this.repo.findByCode(organizationId, data.customerCode);
    if (existingCode) {
      throw new ConflictError(`A customer with code "${data.customerCode}" already exists`);
    }

    const created = await this.repo.create({
      organizationId,
      customerCode: data.customerCode,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      address: data.address ?? null,
      city: data.city ?? null,
      state: data.state ?? null,
      country: data.country ?? null,
      postalCode: data.postalCode ?? null,
      taxNumber: data.taxNumber ?? null,
      status: data.status ?? 'ACTIVE',
    });

    return CustomerMapper.toResponseDto(created);
  }

  // ─── Update ─────────────────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdateCustomerDto
  ): Promise<CustomerResponseDto> {
    // Ensure the customer exists in this tenant
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Customer with ID ${id} not found`);
    }

    // Guard: if email is being changed, check uniqueness within tenant
    if (data.email && data.email !== existing.email) {
      const emailTaken = await this.repo.findByEmail(organizationId, data.email);
      if (emailTaken) {
        throw new ConflictError(`A customer with email "${data.email}" already exists`);
      }
    }

    // Guard: if code is being changed, check uniqueness within tenant
    if (data.customerCode && data.customerCode !== existing.customerCode) {
      const codeTaken = await this.repo.findByCode(organizationId, data.customerCode);
      if (codeTaken) {
        throw new ConflictError(`A customer with code "${data.customerCode}" already exists`);
      }
    }

    const updated = await this.repo.update(organizationId, id, data);
    return CustomerMapper.toResponseDto(updated!);
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Customer with ID ${id} not found`);
    }
    await this.repo.delete(organizationId, id);
  }
}

