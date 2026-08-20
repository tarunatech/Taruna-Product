import { CustomerRepository } from '../repositories/customer.repository';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  CustomerQueryDto,
  CustomerResponseDto,
} from '../dto/customer.dto';
import { CustomerMapper } from '../mappers/customer.mapper';
import { NotFoundError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';
import { ConflictError } from '../../../../common/errors/HttpErrors';

export class CustomerService {
  constructor(private repo: CustomerRepository = new CustomerRepository()) {}

  // ─── List with pagination & filters ────────────────────────────────────────
  async getAll(query: CustomerQueryDto): Promise<PaginatedResult<CustomerResponseDto>> {
    const { items, total } = await this.repo.findAll(query);
    const page  = query.page  || 1;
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
  async getById(id: string): Promise<CustomerResponseDto> {
    const item = await this.repo.findById(id);
    if (!item) {
      throw new NotFoundError(`Customer with ID ${id} not found`);
    }
    return CustomerMapper.toResponseDto(item);
  }

  // ─── Create ─────────────────────────────────────────────────────────────────
  async create(data: CreateCustomerDto): Promise<CustomerResponseDto> {
    // Guard: email must be unique
    const existingEmail = await this.repo.findByEmail(data.email);
    if (existingEmail) {
      throw new ConflictError(`A customer with email "${data.email}" already exists`);
    }

    // Guard: customer code must be unique
    const existingCode = await this.repo.findByCode(data.customerCode);
    if (existingCode) {
      throw new ConflictError(`A customer with code "${data.customerCode}" already exists`);
    }

    const created = await this.repo.create({
      customerCode:   data.customerCode,
      name:           data.name,
      email:          data.email,
      phone:          data.phone    ?? null,
      address:        data.address  ?? null,
      city:           data.city     ?? null,
      state:          data.state    ?? null,
      country:        data.country  ?? null,
      postalCode:     data.postalCode  ?? null,
      taxNumber:      data.taxNumber   ?? null,
      status:         data.status   ?? 'ACTIVE',
      organizationId: data.organizationId ?? null,
    });

    return CustomerMapper.toResponseDto(created);
  }

  // ─── Update ─────────────────────────────────────────────────────────────────
  async update(id: string, data: UpdateCustomerDto): Promise<CustomerResponseDto> {
    // Ensure the customer exists
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Customer with ID ${id} not found`);
    }

    // Guard: if email is being changed, check uniqueness
    if (data.email && data.email !== existing.email) {
      const emailTaken = await this.repo.findByEmail(data.email);
      if (emailTaken) {
        throw new ConflictError(`A customer with email "${data.email}" already exists`);
      }
    }

    // Guard: if code is being changed, check uniqueness
    if (data.customerCode && data.customerCode !== existing.customerCode) {
      const codeTaken = await this.repo.findByCode(data.customerCode);
      if (codeTaken) {
        throw new ConflictError(`A customer with code "${data.customerCode}" already exists`);
      }
    }

    const updated = await this.repo.update(id, data);
    return CustomerMapper.toResponseDto(updated!);
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Customer with ID ${id} not found`);
    }
    await this.repo.delete(id);
  }
}
