import { TransferRepository } from '../repositories/transfer.repository';
import { WarehouseRepository } from '../../warehouses/repositories/warehouse.repository';
import { ProductRepository } from '../../products/repositories/product.repository';
import { StockRepository } from '../../stock/repositories/stock.repository';
import {
  CreateTransferDto,
  TransferQueryDto,
  TransferResponseDto,
} from '../dto/transfer.dto';
import { TransferMapper } from '../mappers/transfer.mapper';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';
import { platformAuditService } from '../../../../platform/services/audit/audit.service';
import { platformEventBus } from '../../../../platform/events';

export class TransferService {
  constructor(
    private repo: TransferRepository = new TransferRepository(),
    private warehouseRepo: WarehouseRepository = new WarehouseRepository(),
    private productRepo: ProductRepository = new ProductRepository(),
    private stockRepo: StockRepository = new StockRepository()
  ) {}

  async getAll(
    organizationId: string,
    query: TransferQueryDto
  ): Promise<PaginatedResult<TransferResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 20;

    return {
      items: TransferMapper.toResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(organizationId: string, id: string): Promise<TransferResponseDto> {
    const transfer = await this.repo.findById(organizationId, id);
    if (!transfer) {
      throw new NotFoundError(`Stock transfer with ID "${id}" was not found`);
    }
    return TransferMapper.toResponseDto(transfer);
  }

  async create(
    organizationId: string,
    data: CreateTransferDto,
    userId?: string
  ): Promise<TransferResponseDto> {
    if (data.sourceWarehouseId === data.destinationWarehouseId) {
      throw new BadRequestError('Source and destination warehouse cannot be the same');
    }

    const sourceWh = await this.warehouseRepo.findById(organizationId, data.sourceWarehouseId);
    if (!sourceWh) {
      throw new NotFoundError(`Source warehouse with ID "${data.sourceWarehouseId}" was not found`);
    }

    const destWh = await this.warehouseRepo.findById(organizationId, data.destinationWarehouseId);
    if (!destWh) {
      throw new NotFoundError(`Destination warehouse with ID "${data.destinationWarehouseId}" was not found`);
    }

    // Verify all products exist
    for (const item of data.items) {
      const prod = await this.productRepo.findById(organizationId, item.productId);
      if (!prod) {
        throw new NotFoundError(`Product with ID "${item.productId}" was not found`);
      }
    }

    const transferNumber = await this.repo.generateNextNumber(organizationId);

    const created = await this.repo.createWithItems(
      organizationId,
      {
        organizationId,
        transferNumber,
        sourceWarehouseId: data.sourceWarehouseId,
        destinationWarehouseId: data.destinationWarehouseId,
        status: 'DRAFT',
        transferDate: data.transferDate || new Date(),
        notes: data.notes ?? null,
        createdById: userId ?? null,
      },
      data.items
    );

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'CREATE',
        module: 'inventory',
        entityType: 'stock_transfer',
        entityId: created.id,
        newValues: created as unknown as Record<string, unknown>,
      });
    }

    return TransferMapper.toResponseDto(created);
  }

  async markInTransit(organizationId: string, id: string, userId?: string): Promise<TransferResponseDto> {
    const transfer = await this.repo.findById(organizationId, id);
    if (!transfer) {
      throw new NotFoundError(`Stock transfer with ID "${id}" was not found`);
    }

    if (transfer.status !== 'DRAFT' && transfer.status !== 'PENDING') {
      throw new BadRequestError(`Cannot mark transfer as in transit from status "${transfer.status}"`);
    }

    await this.repo.updateStatus(organizationId, id, 'IN_TRANSIT');

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'STATUS_CHANGE',
        module: 'inventory',
        entityType: 'stock_transfer',
        entityId: id,
        newValues: { status: 'IN_TRANSIT' },
      });
    }

    const updated = await this.repo.findById(organizationId, id);
    return TransferMapper.toResponseDto(updated!);
  }

  async complete(organizationId: string, id: string, userId?: string): Promise<TransferResponseDto> {
    const transfer = await this.repo.findById(organizationId, id);
    if (!transfer) {
      throw new NotFoundError(`Stock transfer with ID "${id}" was not found`);
    }

    if (transfer.status === 'COMPLETED') {
      throw new BadRequestError('Transfer is already completed');
    }
    if (transfer.status === 'CANCELLED') {
      throw new BadRequestError('Cannot complete a cancelled transfer');
    }

    // Execute physical stock movement across ledger
    if (transfer.items && transfer.items.length > 0) {
      for (const item of transfer.items) {
        // Deduct from source warehouse
        await this.stockRepo.adjustStockOnHand(
          organizationId,
          item.productId,
          transfer.sourceWarehouseId,
          -item.quantity
        );

        // Add to destination warehouse
        await this.stockRepo.adjustStockOnHand(
          organizationId,
          item.productId,
          transfer.destinationWarehouseId,
          item.quantity
        );
      }
    }

    await this.repo.updateStatus(organizationId, id, 'COMPLETED', new Date());

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'COMPLETE',
        module: 'inventory',
        entityType: 'stock_transfer',
        entityId: id,
        newValues: { status: 'COMPLETED', completedAt: new Date() },
      });
    }

    await platformEventBus.publish({
      eventName: 'inventory.transfer.completed',
      version: 1,
      organizationId,
      actor: userId ? { userId } : { userId: 'system', system: true },
      payload: {
        transferId: id,
        transferNumber: transfer.transferNumber,
        sourceWarehouseId: transfer.sourceWarehouseId,
        destinationWarehouseId: transfer.destinationWarehouseId,
      },
    });

    const updated = await this.repo.findById(organizationId, id);
    return TransferMapper.toResponseDto(updated!);
  }

  async cancel(organizationId: string, id: string, userId?: string): Promise<TransferResponseDto> {
    const transfer = await this.repo.findById(organizationId, id);
    if (!transfer) {
      throw new NotFoundError(`Stock transfer with ID "${id}" was not found`);
    }

    if (transfer.status === 'COMPLETED') {
      throw new BadRequestError('Cannot cancel an already completed transfer');
    }
    if (transfer.status === 'CANCELLED') {
      throw new BadRequestError('Transfer is already cancelled');
    }

    await this.repo.updateStatus(organizationId, id, 'CANCELLED');

    if (userId) {
      await platformAuditService.log({
        organizationId,
        actorUserId: userId,
        action: 'CANCEL',
        module: 'inventory',
        entityType: 'stock_transfer',
        entityId: id,
        newValues: { status: 'CANCELLED' },
      });
    }

    const updated = await this.repo.findById(organizationId, id);
    return TransferMapper.toResponseDto(updated!);
  }
}
