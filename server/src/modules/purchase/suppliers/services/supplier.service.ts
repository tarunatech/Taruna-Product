import { SupplierRepository } from '../repositories/supplier.repository';
import {
  CreateSupplierDto,
  UpdateSupplierDto,
  SupplierQueryDto,
  SupplierResponseDto,
} from '../dto/supplier.dto';
import { SupplierMapper } from '../mappers/supplier.mapper';
import { NotFoundError, ConflictError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class SupplierService {
  constructor(private repo: SupplierRepository = new SupplierRepository()) {}

  // ─── List with pagination & filters ────────────────────────────────────────
  async getAll(
    organizationId: string,
    query: SupplierQueryDto
  ): Promise<PaginatedResult<SupplierResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: SupplierMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── Get single supplier ────────────────────────────────────────────────────
  async getById(organizationId: string, id: string): Promise<SupplierResponseDto> {
    const item = await this.repo.findById(organizationId, id);
    if (!item) {
      throw new NotFoundError(`Supplier with ID ${id} not found`);
    }
    return SupplierMapper.toResponseDto(item);
  }

  // ─── Create ─────────────────────────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreateSupplierDto
  ): Promise<SupplierResponseDto> {
    // Guard: email must be unique within this organization
    const existingEmail = await this.repo.findByEmail(organizationId, data.email);
    if (existingEmail) {
      throw new ConflictError(`A supplier with email "${data.email}" already exists`);
    }

    // Guard: supplier code must be unique within this organization
    const existingCode = await this.repo.findByCode(organizationId, data.supplierCode);
    if (existingCode) {
      throw new ConflictError(`A supplier with code "${data.supplierCode}" already exists`);
    }

    const created = await this.repo.create({
      organizationId,
      supplierCode: data.supplierCode,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      address: data.address ?? null,
      city: data.city ?? null,
      state: data.state ?? null,
      country: data.country ?? null,
      postalCode: data.postalCode ?? null,
      taxNumber: data.taxNumber ?? null,
      bankDetails: data.bankDetails ?? null,
      status: data.status ?? 'ACTIVE',
    });

    return SupplierMapper.toResponseDto(created);
  }

  // ─── Update ─────────────────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdateSupplierDto
  ): Promise<SupplierResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Supplier with ID ${id} not found`);
    }

    // Guard: if email is being changed, check uniqueness within tenant
    if (data.email && data.email !== existing.email) {
      const emailTaken = await this.repo.findByEmail(organizationId, data.email);
      if (emailTaken) {
        throw new ConflictError(`A supplier with email "${data.email}" already exists`);
      }
    }

    // Guard: if code is being changed, check uniqueness within tenant
    if (data.supplierCode && data.supplierCode !== existing.supplierCode) {
      const codeTaken = await this.repo.findByCode(organizationId, data.supplierCode);
      if (codeTaken) {
        throw new ConflictError(`A supplier with code "${data.supplierCode}" already exists`);
      }
    }

    const updated = await this.repo.update(organizationId, id, data);
    return SupplierMapper.toResponseDto(updated!);
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Supplier with ID ${id} not found`);
    }
    await this.repo.delete(organizationId, id);
  }
}
