import { SupplierBillRepository } from '../repositories/supplierBill.repository';
import { SupplierRepository } from '../../suppliers/repositories/supplier.repository';
import { PurchaseOrderRepository } from '../../purchaseOrders/repositories/purchaseOrder.repository';
import {
  CreateSupplierBillDto,
  UpdateSupplierBillDto,
  SupplierBillQueryDto,
  SupplierBillResponseDto,
  SupplierBillListResponseDto,
  SupplierBillItemInputDto,
  RecordBillPaymentDto,
} from '../dto/supplierBill.dto';
import { SupplierBillStatus, CalculatedBillTotals } from '../types/supplierBill.types';
import { SupplierBillMapper } from '../mappers/supplierBill.mapper';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class SupplierBillService {
  constructor(
    private repo: SupplierBillRepository = new SupplierBillRepository(),
    private supplierRepo: SupplierRepository = new SupplierRepository(),
    private poRepo: PurchaseOrderRepository = new PurchaseOrderRepository()
  ) {}

  // ─── Financial Calculation Engine ──────────────────────────────────────────
  private calculateTotals(items: SupplierBillItemInputDto[]): CalculatedBillTotals {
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
      amountDue: Number(totalAmount.toFixed(2)),
      items: calculatedItems,
    };
  }

  // ─── List Supplier Bills ────────────────────────────────────────────────────
  async getAll(
    organizationId: string,
    query: SupplierBillQueryDto
  ): Promise<PaginatedResult<SupplierBillListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: SupplierBillMapper.toListResponseDtoList(items),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Get Single Supplier Bill ───────────────────────────────────────────────
  async getById(organizationId: string, id: string): Promise<SupplierBillResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Supplier bill with ID "${id}" was not found`);
    }
    return SupplierBillMapper.toResponseDto(result);
  }

  // ─── Create Supplier Bill ───────────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreateSupplierBillDto,
    userId?: string
  ): Promise<SupplierBillResponseDto> {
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

    const billNumber = await this.repo.generateNextNumber(organizationId);
    const calculated = this.calculateTotals(data.items);

    const created = await this.repo.create(
      organizationId,
      {
        organizationId,
        billNumber,
        supplierId: data.supplierId,
        purchaseOrderId: data.purchaseOrderId ?? null,
        status: 'DRAFT',
        billDate: data.billDate ? new Date(data.billDate) : new Date(),
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        amountPaid: 0,
        amountDue: calculated.totalAmount,
        currency: data.currency || 'USD',
        paymentMethod: null,
        paymentReference: null,
        notes: data.notes ?? null,
        createdById: userId || null,
      },
      calculated.items
    );

    return SupplierBillMapper.toResponseDto(created);
  }

  // ─── Update Supplier Bill ───────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdateSupplierBillDto
  ): Promise<SupplierBillResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Supplier bill with ID "${id}" was not found`);
    }

    // Only DRAFT bills can be edited
    if (existing.supplierBill.status !== 'DRAFT') {
      throw new BadRequestError(
        `Cannot modify supplier bill "${existing.supplierBill.billNumber}" because it is already ${existing.supplierBill.status.toLowerCase()}. Only DRAFT bills can be edited.`
      );
    }

    if (data.supplierId && data.supplierId !== existing.supplierBill.supplierId) {
      const supplier = await this.supplierRepo.findById(organizationId, data.supplierId);
      if (!supplier) {
        throw new NotFoundError(`Supplier with ID "${data.supplierId}" was not found`);
      }
    }

    let updateFields: Record<string, any> = {
      ...(data.supplierId ? { supplierId: data.supplierId } : {}),
      ...(data.dueDate !== undefined ? { dueDate: data.dueDate ? new Date(data.dueDate) : null } : {}),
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
        amountDue: calculated.totalAmount - Number(existing.supplierBill.amountPaid),
      };
      itemsToUpdate = calculated.items;
    }

    const updated = await this.repo.update(organizationId, id, updateFields, itemsToUpdate);
    if (!updated) {
      throw new NotFoundError(`Supplier bill with ID "${id}" was not found`);
    }
    return SupplierBillMapper.toResponseDto(updated);
  }

  // ─── Update Supplier Bill Status ────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: SupplierBillStatus
  ): Promise<SupplierBillResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Supplier bill with ID "${id}" was not found`);
    }

    const currentStatus = existing.supplierBill.status;

    if (currentStatus === 'PAID') {
      throw new BadRequestError('Paid bills are completed and cannot change status');
    }
    if (currentStatus === 'CANCELLED') {
      throw new BadRequestError('Cancelled bills cannot be reopened');
    }

    await this.repo.updateStatus(organizationId, id, status);
    const updated = await this.repo.findById(organizationId, id);
    return SupplierBillMapper.toResponseDto(updated!);
  }

  // ─── Record Payment Against Bill ────────────────────────────────────────────
  async recordPayment(
    organizationId: string,
    id: string,
    data: RecordBillPaymentDto
  ): Promise<SupplierBillResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Supplier bill with ID "${id}" was not found`);
    }

    const { supplierBill: bill } = existing;

    if (bill.status === 'CANCELLED') {
      throw new BadRequestError('Cannot record payment on a cancelled bill');
    }

    if (Number(bill.amountDue) <= 0) {
      throw new BadRequestError(`Supplier bill "${bill.billNumber}" is already fully paid`);
    }

    await this.repo.recordPayment(
      organizationId,
      id,
      data.amountPaid,
      data.paymentMethod,
      data.paymentReference
    );

    const updatedDetail = await this.repo.findById(organizationId, id);
    return SupplierBillMapper.toResponseDto(updatedDetail!);
  }

  // ─── Delete Supplier Bill ───────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Supplier bill with ID "${id}" was not found`);
    }

    if (
      existing.supplierBill.status !== 'DRAFT' &&
      existing.supplierBill.status !== 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot delete supplier bill in "${existing.supplierBill.status}" status. Please cancel it first.`
      );
    }

    await this.repo.delete(organizationId, id);
  }
}
