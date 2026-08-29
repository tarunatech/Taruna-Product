import { ReceiptRepository } from '../repositories/receipt.repository';
import { SupplierRepository } from '../../suppliers/repositories/supplier.repository';
import { PurchaseOrderRepository } from '../../purchaseOrders/repositories/purchaseOrder.repository';
import {
  CreateReceiptDto,
  UpdateReceiptDto,
  ReceiptQueryDto,
  ReceiptResponseDto,
  ReceiptListResponseDto,
  ReceiptItemInputDto,
} from '../dto/receipt.dto';
import { ReceiptStatus } from '../types/receipt.types';
import { ReceiptMapper } from '../mappers/receipt.mapper';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class ReceiptService {
  constructor(
    private repo: ReceiptRepository = new ReceiptRepository(),
    private supplierRepo: SupplierRepository = new SupplierRepository(),
    private poRepo: PurchaseOrderRepository = new PurchaseOrderRepository()
  ) {}

  // ─── Calculate total from receipt items ────────────────────────────────────
  private calculateTotal(items: ReceiptItemInputDto[]): number {
    return items.reduce((sum, item) => {
      return sum + Number(item.quantityReceived) * Number(item.unitPrice);
    }, 0);
  }

  // ─── List Receipts ──────────────────────────────────────────────────────────
  async getAll(
    organizationId: string,
    query: ReceiptQueryDto
  ): Promise<PaginatedResult<ReceiptListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: ReceiptMapper.toListResponseDtoList(items),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Get Single Receipt ─────────────────────────────────────────────────────
  async getById(organizationId: string, id: string): Promise<ReceiptResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Receipt with ID "${id}" was not found`);
    }
    return ReceiptMapper.toResponseDto(result);
  }

  // ─── Create Receipt ─────────────────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreateReceiptDto,
    userId?: string
  ): Promise<ReceiptResponseDto> {
    const supplier = await this.supplierRepo.findById(organizationId, data.supplierId);
    if (!supplier) {
      throw new NotFoundError(`Supplier with ID "${data.supplierId}" was not found`);
    }

    if (data.purchaseOrderId) {
      const po = await this.poRepo.findById(organizationId, data.purchaseOrderId);
      if (!po) {
        throw new NotFoundError(`Purchase order with ID "${data.purchaseOrderId}" was not found`);
      }
    }

    const receiptNumber = await this.repo.generateNextNumber(organizationId);
    const totalAmount = Number(this.calculateTotal(data.items).toFixed(2));

    const mappedItems = data.items.map((item, index) => ({
      itemDescription:  item.itemDescription,
      quantityOrdered:  Number(item.quantityOrdered || 0),
      quantityReceived: Number(item.quantityReceived),
      unitPrice:        Number(item.unitPrice),
      lineTotal:        Number((Number(item.quantityReceived) * Number(item.unitPrice)).toFixed(2)),
      orderIndex:       item.orderIndex ?? index,
    }));

    const created = await this.repo.create(
      organizationId,
      {
        organizationId,
        receiptNumber,
        supplierId: data.supplierId,
        purchaseOrderId: data.purchaseOrderId ?? null,
        status: 'DRAFT',
        receiptDate: data.receiptDate ? new Date(data.receiptDate) : new Date(),
        totalAmount,
        currency: data.currency || 'USD',
        notes: data.notes ?? null,
        createdById: userId || null,
      },
      mappedItems
    );

    return ReceiptMapper.toResponseDto(created);
  }

  // ─── Update Receipt ─────────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdateReceiptDto
  ): Promise<ReceiptResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Receipt with ID "${id}" was not found`);
    }

    if (existing.receipt.status !== 'DRAFT') {
      throw new BadRequestError(
        `Cannot modify receipt "${existing.receipt.receiptNumber}" because it is already ${existing.receipt.status.toLowerCase()}`
      );
    }

    let updateFields: Record<string, any> = {
      ...(data.supplierId ? { supplierId: data.supplierId } : {}),
      ...(data.receiptDate !== undefined ? { receiptDate: data.receiptDate ? new Date(data.receiptDate) : null } : {}),
      ...(data.currency ? { currency: data.currency } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    };

    let itemsToUpdate = undefined;
    if (data.items && data.items.length > 0) {
      const totalAmount = Number(this.calculateTotal(data.items).toFixed(2));
      updateFields = { ...updateFields, totalAmount };
      itemsToUpdate = data.items.map((item, index) => ({
        itemDescription:  item.itemDescription,
        quantityOrdered:  Number(item.quantityOrdered || 0),
        quantityReceived: Number(item.quantityReceived),
        unitPrice:        Number(item.unitPrice),
        lineTotal:        Number((Number(item.quantityReceived) * Number(item.unitPrice)).toFixed(2)),
        orderIndex:       item.orderIndex ?? index,
      }));
    }

    const updated = await this.repo.update(organizationId, id, updateFields, itemsToUpdate);
    if (!updated) {
      throw new NotFoundError(`Receipt with ID "${id}" was not found`);
    }
    return ReceiptMapper.toResponseDto(updated);
  }

  // ─── Update Receipt Status ──────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: ReceiptStatus
  ): Promise<ReceiptResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Receipt with ID "${id}" was not found`);
    }

    const currentStatus = existing.receipt.status;
    if (currentStatus === 'CONFIRMED') {
      throw new BadRequestError('Confirmed receipts are finalized and cannot change status');
    }
    if (currentStatus === 'CANCELLED') {
      throw new BadRequestError('Cancelled receipts cannot be reopened');
    }

    await this.repo.updateStatus(organizationId, id, status);
    const updated = await this.repo.findById(organizationId, id);
    return ReceiptMapper.toResponseDto(updated!);
  }

  // ─── Delete Receipt ─────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Receipt with ID "${id}" was not found`);
    }

    if (
      existing.receipt.status !== 'DRAFT' &&
      existing.receipt.status !== 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot delete receipt in "${existing.receipt.status}" status. Please cancel it first.`
      );
    }

    await this.repo.delete(organizationId, id);
  }
}
