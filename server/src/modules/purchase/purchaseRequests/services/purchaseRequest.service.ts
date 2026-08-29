import { PurchaseRequestRepository } from '../repositories/purchaseRequest.repository';
import { SupplierRepository } from '../../suppliers/repositories/supplier.repository';
import {
  CreatePurchaseRequestDto,
  UpdatePurchaseRequestDto,
  PurchaseRequestQueryDto,
  PurchaseRequestResponseDto,
  PurchaseRequestListResponseDto,
  PurchaseRequestItemInputDto,
} from '../dto/purchaseRequest.dto';
import { PurchaseRequestStatus, CalculatedPRTotals } from '../types/purchaseRequest.types';
import { PurchaseRequestMapper } from '../mappers/purchaseRequest.mapper';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class PurchaseRequestService {
  constructor(
    private repo: PurchaseRequestRepository = new PurchaseRequestRepository(),
    private supplierRepo: SupplierRepository = new SupplierRepository()
  ) {}

  // ─── Financial Calculation Engine ──────────────────────────────────────────
  private calculateTotals(items: PurchaseRequestItemInputDto[]): CalculatedPRTotals {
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

  // ─── List Purchase Requests ─────────────────────────────────────────────────
  async getAll(
    organizationId: string,
    query: PurchaseRequestQueryDto
  ): Promise<PaginatedResult<PurchaseRequestListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: PurchaseRequestMapper.toListResponseDtoList(items),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Get Single Purchase Request ────────────────────────────────────────────
  async getById(organizationId: string, id: string): Promise<PurchaseRequestResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Purchase request with ID "${id}" was not found`);
    }
    return PurchaseRequestMapper.toResponseDto(result);
  }

  // ─── Create Purchase Request ────────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreatePurchaseRequestDto,
    userId?: string
  ): Promise<PurchaseRequestResponseDto> {
    // Verify supplier exists if provided
    if (data.supplierId) {
      const supplier = await this.supplierRepo.findById(organizationId, data.supplierId);
      if (!supplier) {
        throw new NotFoundError(`Supplier with ID "${data.supplierId}" was not found`);
      }
    }

    const requestNumber = await this.repo.generateNextNumber(organizationId);
    const calculated = this.calculateTotals(data.items);

    const created = await this.repo.create(
      organizationId,
      {
        organizationId,
        requestNumber,
        supplierId: data.supplierId ?? null,
        status: 'DRAFT',
        requestDate: data.requestDate ? new Date(data.requestDate) : new Date(),
        requiredBy: data.requiredBy ? new Date(data.requiredBy) : null,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        currency: data.currency || 'USD',
        notes: data.notes ?? null,
        createdById: userId || null,
        approvedById: null,
      },
      calculated.items
    );

    return PurchaseRequestMapper.toResponseDto(created);
  }

  // ─── Update Purchase Request ────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdatePurchaseRequestDto
  ): Promise<PurchaseRequestResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Purchase request with ID "${id}" was not found`);
    }

    // Only DRAFT requests can be edited
    if (existing.purchaseRequest.status !== 'DRAFT') {
      throw new BadRequestError(
        `Cannot modify purchase request "${existing.purchaseRequest.requestNumber}" because it is already ${existing.purchaseRequest.status.toLowerCase()}`
      );
    }

    if (data.supplierId && data.supplierId !== existing.purchaseRequest.supplierId) {
      const supplier = await this.supplierRepo.findById(organizationId, data.supplierId);
      if (!supplier) {
        throw new NotFoundError(`Supplier with ID "${data.supplierId}" was not found`);
      }
    }

    let updateFields: Record<string, any> = {
      ...(data.supplierId !== undefined ? { supplierId: data.supplierId } : {}),
      ...(data.requiredBy !== undefined ? { requiredBy: data.requiredBy ? new Date(data.requiredBy) : null } : {}),
      ...(data.currency ? { currency: data.currency } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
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
      throw new NotFoundError(`Purchase request with ID "${id}" was not found`);
    }

    return PurchaseRequestMapper.toResponseDto(updated);
  }

  // ─── Update Purchase Request Status ────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: PurchaseRequestStatus
  ): Promise<PurchaseRequestResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Purchase request with ID "${id}" was not found`);
    }

    const currentStatus = existing.purchaseRequest.status;

    if (currentStatus === 'CANCELLED') {
      throw new BadRequestError('Cancelled purchase requests cannot be reopened');
    }
    if (currentStatus === 'CONVERTED') {
      throw new BadRequestError('Converted purchase requests cannot change status');
    }

    await this.repo.updateStatus(organizationId, id, status);
    const updated = await this.repo.findById(organizationId, id);
    return PurchaseRequestMapper.toResponseDto(updated!);
  }

  // ─── Delete Purchase Request ────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Purchase request with ID "${id}" was not found`);
    }

    if (
      existing.purchaseRequest.status !== 'DRAFT' &&
      existing.purchaseRequest.status !== 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot delete purchase request in "${existing.purchaseRequest.status}" status. Please cancel it first.`
      );
    }

    await this.repo.delete(organizationId, id);
  }
}
