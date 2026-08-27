import { WarehouseRepository } from '../repositories/warehouse.repository';
import {
  CreateWarehouseDto,
  UpdateWarehouseDto,
  WarehouseQueryDto,
  WarehouseResponseDto,
} from '../dto/warehouse.dto';
import { WarehouseMapper } from '../mappers/warehouse.mapper';
import { NotFoundError, ConflictError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';
import { platformAuditService } from '../../../../platform/services/audit/audit.service';

export class WarehouseService {
  constructor(private repo: WarehouseRepository = new WarehouseRepository()) {}

  async getAll(
    organizationId: string,
    query: WarehouseQueryDto
  ): Promise<PaginatedResult<WarehouseResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 20;

    return {
      items: WarehouseMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(organizationId: string, id: string): Promise<WarehouseResponseDto> {
    const warehouse = await this.repo.findById(organizationId, id);
    if (!warehouse) {
      throw new NotFoundError(`Warehouse with ID "${id}" was not found`);
    }
    return WarehouseMapper.toResponseDto(warehouse);
  }

  async create(
    organizationId: string,
    data: CreateWarehouseDto,
    userId?: string
  ): Promise<WarehouseResponseDto> {
    const existing = await this.repo.findByCode(organizationId, data.code);
    if (existing) {
      throw new ConflictError(`Warehouse with code "${data.code}" already exists in this organization`);
    }

    const totalWarehouses = await this.repo.count(organizationId);
    // If it's the first warehouse, make it default by default
    let isDefault = data.isDefault ?? false;
    if (totalWarehouses === 0) {
      isDefault = true;
    }

    if (isDefault) {
      await this.repo.clearDefaults(organizationId);
    }

    const created = await this.repo.create({
      organizationId,
      code: data.code,
      name: data.name,
      address: data.address ?? null,
      city: data.city ?? null,
      state: data.state ?? null,
      country: data.country ?? null,
      postalCode: data.postalCode ?? null,
      isDefault,
      isActive: data.isActive ?? true,
    });

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'CREATE',
        module: 'inventory',
        entityType: 'warehouse',
        entityId: created.id,
        newValues: created,
      });
    }

    return WarehouseMapper.toResponseDto(created);
  }

  async update(
    organizationId: string,
    id: string,
    data: UpdateWarehouseDto,
    userId?: string
  ): Promise<WarehouseResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Warehouse with ID "${id}" was not found`);
    }

    if (data.code && data.code !== existing.code) {
      const duplicateCode = await this.repo.findByCode(organizationId, data.code);
      if (duplicateCode) {
        throw new ConflictError(`Warehouse with code "${data.code}" already exists in this organization`);
      }
    }

    if (data.isDefault) {
      await this.repo.clearDefaults(organizationId, id);
    }

    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) {
      throw new NotFoundError(`Failed to update warehouse with ID "${id}"`);
    }

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'UPDATE',
        module: 'inventory',
        entityType: 'warehouse',
        entityId: id,
        oldValues: existing,
        newValues: updated,
      });
    }

    return WarehouseMapper.toResponseDto(updated);
  }

  async setDefault(organizationId: string, id: string, userId?: string): Promise<WarehouseResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Warehouse with ID "${id}" was not found`);
    }

    if (!existing.isActive) {
      throw new BadRequestError('Cannot set an inactive warehouse as default');
    }

    await this.repo.clearDefaults(organizationId, id);
    const updated = await this.repo.update(organizationId, id, { isDefault: true });

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'UPDATE',
        module: 'inventory',
        entityType: 'warehouse',
        entityId: id,
        oldValues: existing,
        newValues: updated,
      });
    }

    return WarehouseMapper.toResponseDto(updated!);
  }

  async delete(organizationId: string, id: string, userId?: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Warehouse with ID "${id}" was not found`);
    }

    if (existing.isDefault) {
      throw new BadRequestError('Cannot delete the default warehouse. Designate another warehouse as default first.');
    }

    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) {
      throw new NotFoundError(`Warehouse with ID "${id}" could not be deleted`);
    }

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'DELETE',
        module: 'inventory',
        entityType: 'warehouse',
        entityId: id,
        oldValues: existing,
      });
    }
  }
}
