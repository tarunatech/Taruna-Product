import { AdjustmentRepository } from '../repositories/adjustment.repository';
import { WarehouseRepository } from '../../warehouses/repositories/warehouse.repository';
import { ProductRepository } from '../../products/repositories/product.repository';
import { StockRepository } from '../../stock/repositories/stock.repository';
import {
  CreateAdjustmentDto,
  AdjustmentQueryDto,
  AdjustmentResponseDto,
} from '../dto/adjustment.dto';
import { AdjustmentMapper } from '../mappers/adjustment.mapper';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';
import { platformAuditService } from '../../../../platform/services/audit/audit.service';
import { platformEventBus } from '../../../../platform/events';

export class AdjustmentService {
  constructor(
    private repo: AdjustmentRepository = new AdjustmentRepository(),
    private warehouseRepo: WarehouseRepository = new WarehouseRepository(),
    private productRepo: ProductRepository = new ProductRepository(),
    private stockRepo: StockRepository = new StockRepository()
  ) {}

  async getAll(
    organizationId: string,
    query: AdjustmentQueryDto
  ): Promise<PaginatedResult<AdjustmentResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 20;

    return {
      items: AdjustmentMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(organizationId: string, id: string): Promise<AdjustmentResponseDto> {
    const adjustment = await this.repo.findById(organizationId, id);
    if (!adjustment) {
      throw new NotFoundError(`Stock adjustment with ID "${id}" was not found`);
    }
    return AdjustmentMapper.toResponseDto(adjustment);
  }

  async create(
    organizationId: string,
    data: CreateAdjustmentDto,
    userId?: string
  ): Promise<AdjustmentResponseDto> {
    const warehouse = await this.warehouseRepo.findById(organizationId, data.warehouseId);
    if (!warehouse) {
      throw new NotFoundError(`Warehouse with ID "${data.warehouseId}" was not found`);
    }

    const calculatedItems = [];

    for (const item of data.items) {
      const prod = await this.productRepo.findById(organizationId, item.productId);
      if (!prod) {
        throw new NotFoundError(`Product with ID "${item.productId}" was not found`);
      }

      const existingStock = await this.stockRepo.findByProductAndWarehouse(
        organizationId,
        item.productId,
        data.warehouseId
      );

      const quantityBefore = existingStock ? existingStock.quantityOnHand : 0;
      const quantityAfter = Math.max(0, quantityBefore + item.quantityAdjusted);

      calculatedItems.push({
        organizationId,
        productId: item.productId,
        quantityBefore,
        quantityAdjusted: item.quantityAdjusted,
        quantityAfter,
      });
    }

    const adjustmentNumber = await this.repo.generateNextNumber(organizationId);

    const created = await this.repo.createWithItems(
      organizationId,
      {
        organizationId,
        adjustmentNumber,
        warehouseId: data.warehouseId,
        reason: data.reason || 'COUNT_DISCREPANCY',
        status: 'DRAFT',
        adjustmentDate: data.adjustmentDate || new Date(),
        notes: data.notes ?? null,
        createdById: userId ?? null,
      },
      calculatedItems
    );

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'CREATE',
        module: 'inventory',
        entityType: 'stock_adjustment',
        entityId: created.id,
        newValues: created as unknown as Record<string, unknown>,
      });
    }

    return AdjustmentMapper.toResponseDto(created);
  }

  async apply(organizationId: string, id: string, userId?: string): Promise<AdjustmentResponseDto> {
    const adjustment = await this.repo.findById(organizationId, id);
    if (!adjustment) {
      throw new NotFoundError(`Stock adjustment with ID "${id}" was not found`);
    }

    if (adjustment.status === 'APPLIED') {
      throw new BadRequestError('Adjustment has already been applied');
    }
    if (adjustment.status === 'CANCELLED') {
      throw new BadRequestError('Cannot apply a cancelled adjustment');
    }

    // Apply adjustments to live stock levels
    if (adjustment.items && adjustment.items.length > 0) {
      for (const item of adjustment.items) {
        await this.stockRepo.adjustStockOnHand(
          organizationId,
          item.productId,
          adjustment.warehouseId,
          item.quantityAdjusted
        );
      }
    }

    await this.repo.updateStatus(organizationId, id, 'APPLIED');

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'APPLY',
        module: 'inventory',
        entityType: 'stock_adjustment',
        entityId: id,
        newValues: { status: 'APPLIED' },
      });
    }

    await platformEventBus.publish({
      eventName: 'inventory.stock.adjusted',
      version: 1,
      organizationId,
      actor: userId ? { userId } : { userId: 'system', system: true },
      payload: {
        adjustmentId: id,
        adjustmentNumber: adjustment.adjustmentNumber,
        warehouseId: adjustment.warehouseId,
        reason: adjustment.reason,
      },
    });

    const updated = await this.repo.findById(organizationId, id);
    return AdjustmentMapper.toResponseDto(updated!);
  }

  async cancel(organizationId: string, id: string, userId?: string): Promise<AdjustmentResponseDto> {
    const adjustment = await this.repo.findById(organizationId, id);
    if (!adjustment) {
      throw new NotFoundError(`Stock adjustment with ID "${id}" was not found`);
    }

    if (adjustment.status === 'APPLIED') {
      throw new BadRequestError('Cannot cancel an already applied adjustment');
    }
    if (adjustment.status === 'CANCELLED') {
      throw new BadRequestError('Adjustment is already cancelled');
    }

    await this.repo.updateStatus(organizationId, id, 'CANCELLED');

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'CANCEL',
        module: 'inventory',
        entityType: 'stock_adjustment',
        entityId: id,
        newValues: { status: 'CANCELLED' },
      });
    }

    const updated = await this.repo.findById(organizationId, id);
    return AdjustmentMapper.toResponseDto(updated!);
  }
}
