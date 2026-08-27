import { CategoryRepository } from '../repositories/category.repository';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
  CategoryQueryDto,
  CategoryResponseDto,
} from '../dto/category.dto';
import { CategoryMapper } from '../mappers/category.mapper';
import { NotFoundError, ConflictError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';
import { platformAuditService } from '../../../../platform/services/audit/audit.service';

export class CategoryService {
  constructor(private repo: CategoryRepository = new CategoryRepository()) {}

  async getAll(
    organizationId: string,
    query: CategoryQueryDto
  ): Promise<PaginatedResult<CategoryResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 20;

    return {
      items: CategoryMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getTree(organizationId: string): Promise<CategoryResponseDto[]> {
    const tree = await this.repo.findTree(organizationId);
    return CategoryMapper.toTreeDtoList(tree);
  }

  async getById(organizationId: string, id: string): Promise<CategoryResponseDto> {
    const category = await this.repo.findById(organizationId, id);
    if (!category) {
      throw new NotFoundError(`Category with ID "${id}" was not found`);
    }
    return CategoryMapper.toResponseDto(category);
  }

  async create(
    organizationId: string,
    data: CreateCategoryDto,
    userId?: string
  ): Promise<CategoryResponseDto> {
    const existing = await this.repo.findByCode(organizationId, data.code);
    if (existing) {
      throw new ConflictError(`Category with code "${data.code}" already exists in this organization`);
    }

    if (data.parentId) {
      const parent = await this.repo.findById(organizationId, data.parentId);
      if (!parent) {
        throw new NotFoundError(`Parent category with ID "${data.parentId}" does not exist`);
      }
    }

    const created = await this.repo.create({
      organizationId,
      name: data.name,
      code: data.code,
      description: data.description ?? null,
      parentId: data.parentId ?? null,
    });

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'CREATE',
        module: 'inventory',
        entityType: 'category',
        entityId: created.id,
        newValues: created,
      });
    }

    return CategoryMapper.toResponseDto(created);
  }

  async update(
    organizationId: string,
    id: string,
    data: UpdateCategoryDto,
    userId?: string
  ): Promise<CategoryResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Category with ID "${id}" was not found`);
    }

    if (data.code && data.code !== existing.code) {
      const duplicateCode = await this.repo.findByCode(organizationId, data.code);
      if (duplicateCode) {
        throw new ConflictError(`Category with code "${data.code}" already exists in this organization`);
      }
    }

    if (data.parentId) {
      if (data.parentId === id) {
        throw new BadRequestError('A category cannot be its own parent');
      }
      const parent = await this.repo.findById(organizationId, data.parentId);
      if (!parent) {
        throw new NotFoundError(`Parent category with ID "${data.parentId}" does not exist`);
      }
    }

    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) {
      throw new NotFoundError(`Failed to update category with ID "${id}"`);
    }

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'UPDATE',
        module: 'inventory',
        entityType: 'category',
        entityId: id,
        oldValues: existing,
        newValues: updated,
      });
    }

    return CategoryMapper.toResponseDto(updated);
  }

  async delete(organizationId: string, id: string, userId?: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Category with ID "${id}" was not found`);
    }

    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) {
      throw new NotFoundError(`Category with ID "${id}" could not be deleted`);
    }

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'DELETE',
        module: 'inventory',
        entityType: 'category',
        entityId: id,
        oldValues: existing,
      });
    }
  }
}
