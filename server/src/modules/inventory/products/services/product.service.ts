import { ProductRepository } from '../repositories/product.repository';
import { CategoryRepository } from '../../categories/repositories/category.repository';
import { WarehouseRepository } from '../../warehouses/repositories/warehouse.repository';
import { StockRepository } from '../../stock/repositories/stock.repository';
import {
  CreateProductDto,
  UpdateProductDto,
  ProductQueryDto,
  ProductResponseDto,
} from '../dto/product.dto';
import { ProductMapper } from '../mappers/product.mapper';
import { NotFoundError, ConflictError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';
import { platformAuditService } from '../../../../platform/services/audit/audit.service';
import { platformEventBus } from '../../../../platform/events';

export class ProductService {
  constructor(
    private repo: ProductRepository = new ProductRepository(),
    private categoryRepo: CategoryRepository = new CategoryRepository(),
    private warehouseRepo: WarehouseRepository = new WarehouseRepository(),
    private stockRepo: StockRepository = new StockRepository()
  ) {}

  async getAll(
    organizationId: string,
    query: ProductQueryDto
  ): Promise<PaginatedResult<ProductResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 20;

    return {
      items: ProductMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(organizationId: string, id: string): Promise<ProductResponseDto> {
    const product = await this.repo.findById(organizationId, id);
    if (!product) {
      throw new NotFoundError(`Product with ID "${id}" was not found`);
    }
    return ProductMapper.toResponseDto(product);
  }

  async create(
    organizationId: string,
    data: CreateProductDto,
    userId?: string
  ): Promise<ProductResponseDto> {
    const existing = await this.repo.findBySku(organizationId, data.sku);
    if (existing) {
      throw new ConflictError(`Product with SKU "${data.sku}" already exists in this organization`);
    }

    if (data.categoryId) {
      const category = await this.categoryRepo.findById(organizationId, data.categoryId);
      if (!category) {
        throw new NotFoundError(`Category with ID "${data.categoryId}" does not exist`);
      }
    }

    const created = await this.repo.create({
      organizationId,
      sku: data.sku,
      name: data.name,
      description: data.description ?? null,
      categoryId: data.categoryId ?? null,
      unitOfMeasure: data.unitOfMeasure || 'PCS',
      costPrice: data.costPrice || 0,
      sellingPrice: data.sellingPrice || 0,
      currency: data.currency || 'USD',
      taxRate: data.taxRate || 0,
      reorderLevel: data.reorderLevel || 0,
      status: data.status || 'ACTIVE',
    });

    // Handle initial stock if provided
    if (data.initialStock && data.initialStock.quantity > 0) {
      let targetWarehouseId = data.initialStock.warehouseId;
      if (!targetWarehouseId) {
        const defaultWh = await this.warehouseRepo.findDefault(organizationId);
        if (defaultWh) {
          targetWarehouseId = defaultWh.id;
        }
      }

      if (targetWarehouseId) {
        await this.stockRepo.upsertStock(
          organizationId,
          created.id,
          targetWarehouseId,
          data.initialStock.quantity,
          0
        );
      }
    }

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'CREATE',
        module: 'inventory',
        entityType: 'product',
        entityId: created.id,
        newValues: created,
      });
    }

    // Publish platform event
    await platformEventBus.publish({
      eventName: 'inventory.product.created',
      version: 1,
      organizationId,
      actor: userId ? { userId } : { userId: 'system', system: true },
      payload: {
        productId: created.id,
        sku: created.sku,
        name: created.name,
        sellingPrice: created.sellingPrice,
      },
    });

    const fullProduct = await this.repo.findById(organizationId, created.id);
    return ProductMapper.toResponseDto(fullProduct || created);
  }

  async update(
    organizationId: string,
    id: string,
    data: UpdateProductDto,
    userId?: string
  ): Promise<ProductResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Product with ID "${id}" was not found`);
    }

    if (data.sku && data.sku !== existing.sku) {
      const duplicateSku = await this.repo.findBySku(organizationId, data.sku);
      if (duplicateSku) {
        throw new ConflictError(`Product with SKU "${data.sku}" already exists in this organization`);
      }
    }

    if (data.categoryId) {
      const category = await this.categoryRepo.findById(organizationId, data.categoryId);
      if (!category) {
        throw new NotFoundError(`Category with ID "${data.categoryId}" does not exist`);
      }
    }

    const updated = await this.repo.update(organizationId, id, data);
    if (!updated) {
      throw new NotFoundError(`Failed to update product with ID "${id}"`);
    }

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'UPDATE',
        module: 'inventory',
        entityType: 'product',
        entityId: id,
        oldValues: existing as unknown as Record<string, unknown>,
        newValues: updated as unknown as Record<string, unknown>,
      });
    }

    const fullProduct = await this.repo.findById(organizationId, id);
    return ProductMapper.toResponseDto(fullProduct || updated);
  }

  async delete(organizationId: string, id: string, userId?: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Product with ID "${id}" was not found`);
    }

    const deleted = await this.repo.delete(organizationId, id);
    if (!deleted) {
      throw new NotFoundError(`Product with ID "${id}" could not be deleted`);
    }

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'DELETE',
        module: 'inventory',
        entityType: 'product',
        entityId: id,
        oldValues: existing as unknown as Record<string, unknown>,
      });
    }
  }
}
