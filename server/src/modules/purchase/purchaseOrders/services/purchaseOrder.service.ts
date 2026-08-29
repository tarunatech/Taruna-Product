import { PurchaseOrderRepository } from '../repositories/purchaseOrder.repository';
import { SupplierRepository } from '../../suppliers/repositories/supplier.repository';
import { PurchaseRequestRepository } from '../../purchaseRequests/repositories/purchaseRequest.repository';
import {
  CreatePurchaseOrderDto,
  UpdatePurchaseOrderDto,
  PurchaseOrderQueryDto,
  PurchaseOrderResponseDto,
  PurchaseOrderListResponseDto,
  PurchaseOrderItemInputDto,
} from '../dto/purchaseOrder.dto';
import { PurchaseOrderStatus, CalculatedPOTotals } from '../types/purchaseOrder.types';
import { PurchaseOrderMapper } from '../mappers/purchaseOrder.mapper';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class PurchaseOrderService {
  constructor(
    private repo: PurchaseOrderRepository = new PurchaseOrderRepository(),
    private supplierRepo: SupplierRepository = new SupplierRepository(),
    private prRepo: PurchaseRequestRepository = new PurchaseRequestRepository()
  ) {}

  // ─── Financial Calculation Engine ──────────────────────────────────────────
  private calculateTotals(items: PurchaseOrderItemInputDto[]): CalculatedPOTotals {
    let subtotal = 0;
    let taxAmount = 0;
    let discountAmount = 0;

    const calculatedItems = items.map((item, index) => {
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice);
      const taxRate = Number(item.taxRate || 0);
      const discount = Number(item.discount || 0);

      const lineSubtotal = qty * price;
      const lineDiscount = discount;
      const lineBase = Math.max(0, lineSubtotal - lineDiscount);
      const lineTax = lineBase * (taxRate / 100);
      const lineTotal = lineBase + lineTax;

      subtotal += lineSubtotal;
      discountAmount += lineDiscount;
      taxAmount += lineTax;

      return {
        itemDescription: item.itemDescription,
        quantity: qty,
        unitPrice: price,
        taxRate,
        discount,
        lineTotal: Number(lineTotal.toFixed(2)),
        orderIndex: index,
      };
    });

    const totalAmount = Math.max(0, subtotal - discountAmount + taxAmount);

    return {
      subtotal: Number(subtotal.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      totalAmount: Number(totalAmount.toFixed(2)),
      items: calculatedItems,
    };
  }

  // ─── List Purchase Orders ───────────────────────────────────────────────────
  async getAll(
    organizationId: string,
    query: PurchaseOrderQueryDto
  ): Promise<PaginatedResult<PurchaseOrderListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: PurchaseOrderMapper.toListResponseDtoList(items),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Get Single Purchase Order ──────────────────────────────────────────────
  async getById(organizationId: string, id: string): Promise<PurchaseOrderResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Purchase order with ID "${id}" was not found`);
    }
    return PurchaseOrderMapper.toResponseDto(result);
  }

  // ─── Create Purchase Order ──────────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreatePurchaseOrderDto,
    userId?: string
  ): Promise<PurchaseOrderResponseDto> {
    // Verify supplier exists
    const supplier = await this.supplierRepo.findById(organizationId, data.supplierId);
    if (!supplier) {
      throw new NotFoundError(`Supplier with ID "${data.supplierId}" was not found`);
    }

    // Verify purchase request exists if provided
    if (data.purchaseRequestId) {
      const pr = await this.prRepo.findById(organizationId, data.purchaseRequestId);
      if (!pr) {
        throw new NotFoundError(`Purchase request with ID "${data.purchaseRequestId}" was not found`);
      }
    }

    const orderNumber = await this.repo.generateNextNumber(organizationId);
    const calculated = this.calculateTotals(data.items);

    const created = await this.repo.create(
      organizationId,
      {
        organizationId,
        orderNumber,
        supplierId: data.supplierId,
        purchaseRequestId: data.purchaseRequestId ?? null,
        status: 'DRAFT',
        orderDate: data.orderDate ? new Date(data.orderDate) : new Date(),
        expectedDelivery: data.expectedDelivery ? new Date(data.expectedDelivery) : null,
        deliveryAddress: data.deliveryAddress ?? null,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        currency: data.currency || 'USD',
        notes: data.notes ?? null,
        terms: data.terms ?? null,
        createdById: userId || null,
      },
      calculated.items
    );

    return PurchaseOrderMapper.toResponseDto(created);
  }

  // ─── Update Purchase Order ──────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdatePurchaseOrderDto
  ): Promise<PurchaseOrderResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Purchase order with ID "${id}" was not found`);
    }

    // Only DRAFT orders can be edited
    if (
      existing.purchaseOrder.status === 'RECEIVED' ||
      existing.purchaseOrder.status === 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot modify purchase order "${existing.purchaseOrder.orderNumber}" because it is already ${existing.purchaseOrder.status.toLowerCase()}`
      );
    }

    if (data.supplierId && data.supplierId !== existing.purchaseOrder.supplierId) {
      const supplier = await this.supplierRepo.findById(organizationId, data.supplierId);
      if (!supplier) {
        throw new NotFoundError(`Supplier with ID "${data.supplierId}" was not found`);
      }
    }

    let updateFields: Record<string, any> = {
      ...(data.supplierId ? { supplierId: data.supplierId } : {}),
      ...(data.expectedDelivery !== undefined ? { expectedDelivery: data.expectedDelivery ? new Date(data.expectedDelivery) : null } : {}),
      ...(data.deliveryAddress !== undefined ? { deliveryAddress: data.deliveryAddress } : {}),
      ...(data.currency ? { currency: data.currency } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.terms !== undefined ? { terms: data.terms } : {}),
    };

    let itemsToUpdate = undefined;
    if (data.items && data.items.length > 0) {
      const calculated = this.calculateTotals(data.items);
      updateFields = {
        ...updateFields,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
      };
      itemsToUpdate = calculated.items;
    }

    const updated = await this.repo.update(organizationId, id, updateFields, itemsToUpdate);
    if (!updated) {
      throw new NotFoundError(`Purchase order with ID "${id}" was not found`);
    }
    return PurchaseOrderMapper.toResponseDto(updated);
  }

  // ─── Update Purchase Order Status (State Machine) ──────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: PurchaseOrderStatus
  ): Promise<PurchaseOrderResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Purchase order with ID "${id}" was not found`);
    }

    const currentStatus = existing.purchaseOrder.status;

    if (currentStatus === 'RECEIVED') {
      throw new BadRequestError('Received purchase orders are completed and cannot change status');
    }
    if (currentStatus === 'CANCELLED') {
      throw new BadRequestError('Cancelled purchase orders cannot be reopened');
    }

    await this.repo.updateStatus(organizationId, id, status);
    const updated = await this.repo.findById(organizationId, id);
    return PurchaseOrderMapper.toResponseDto(updated!);
  }

  // ─── Delete Purchase Order ──────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Purchase order with ID "${id}" was not found`);
    }

    if (
      existing.purchaseOrder.status !== 'DRAFT' &&
      existing.purchaseOrder.status !== 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot delete purchase order in "${existing.purchaseOrder.status}" status. Please cancel it first.`
      );
    }

    await this.repo.delete(organizationId, id);
  }
}
