import { QuotationRepository } from '../repositories/quotation.repository';
import { CustomerRepository } from '../../customers/repositories/customer.repository';
import {
  CreateQuotationDto,
  UpdateQuotationDto,
  QuotationQueryDto,
  QuotationResponseDto,
  QuotationListResponseDto,
  QuotationItemInputDto,
} from '../dto/quotation.dto';
import { QuotationStatus, CalculatedQuotationTotals } from '../types/quotation.types';
import { QuotationMapper } from '../mappers/quotation.mapper';
import {
  NotFoundError,
  BadRequestError,
  ConflictError,
} from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class QuotationService {
  constructor(
    private repo: QuotationRepository = new QuotationRepository(),
    private customerRepo: CustomerRepository = new CustomerRepository()
  ) {}

  // ─── Financial Calculation Engine ──────────────────────────────────────────
  private calculateTotals(items: QuotationItemInputDto[]): CalculatedQuotationTotals {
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

  // ─── List Quotations with Pagination & Filtering ───────────────────────────
  async getAll(
    organizationId: string,
    query: QuotationQueryDto
  ): Promise<PaginatedResult<QuotationListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: QuotationMapper.toListResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── Get Single Quotation by ID (with Customer & Items) ────────────────────
  async getById(
    organizationId: string,
    id: string
  ): Promise<QuotationResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Quotation with ID "${id}" was not found`);
    }
    return QuotationMapper.toResponseDto(result);
  }

  // ─── Create Quotation ──────────────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreateQuotationDto,
    userId?: string
  ): Promise<QuotationResponseDto> {
    // 1. Verify that referenced customer exists in this organization
    const customer = await this.customerRepo.findById(organizationId, data.customerId);
    if (!customer) {
      throw new NotFoundError(
        `Customer with ID "${data.customerId}" was not found in this organization`
      );
    }

    // 2. Resolve quotation number (check uniqueness if supplied, or auto-generate)
    let quotationNumber = data.quotationNumber?.trim();
    if (quotationNumber) {
      const existing = await this.repo.findByNumber(organizationId, quotationNumber);
      if (existing) {
        throw new ConflictError(
          `A quotation with number "${quotationNumber}" already exists in this organization`
        );
      }
    } else {
      quotationNumber = await this.repo.generateNextNumber(organizationId);
    }

    // 3. Compute accurate financial totals
    const calculated = this.calculateTotals(data.items);

    // 4. Create quotation + line items transactionally
    const createdDetail = await this.repo.create(
      organizationId,
      {
        organizationId,
        quotationNumber,
        customerId: data.customerId,
        status: 'DRAFT',
        issueDate: data.issueDate ? new Date(data.issueDate) : new Date(),
        validUntil: data.validUntil ? new Date(data.validUntil) : null,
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

    return QuotationMapper.toResponseDto(createdDetail);
  }

  // ─── Update Quotation ──────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdateQuotationDto
  ): Promise<QuotationResponseDto> {
    // 1. Verify existence
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Quotation with ID "${id}" was not found`);
    }

    // 2. State Guard: prevent editing finalized/terminal quotations
    if (
      existing.quotation.status === 'ACCEPTED' ||
      existing.quotation.status === 'REJECTED'
    ) {
      throw new BadRequestError(
        `Cannot modify quotation "${existing.quotation.quotationNumber}" because it is already ${existing.quotation.status.toLowerCase()}`
      );
    }

    // 3. If customer is updated, verify new customer exists in tenant
    if (data.customerId && data.customerId !== existing.quotation.customerId) {
      const customer = await this.customerRepo.findById(organizationId, data.customerId);
      if (!customer) {
        throw new NotFoundError(
          `Customer with ID "${data.customerId}" was not found in this organization`
        );
      }
    }

    // 4. If items are provided, recompute totals; otherwise preserve current totals
    let updateFields: Record<string, any> = {
      ...(data.customerId ? { customerId: data.customerId } : {}),
      ...(data.issueDate ? { issueDate: new Date(data.issueDate) } : {}),
      ...(data.validUntil !== undefined
        ? { validUntil: data.validUntil ? new Date(data.validUntil) : null }
        : {}),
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

    const updatedDetail = await this.repo.update(
      organizationId,
      id,
      updateFields,
      itemsToUpdate
    );

    if (!updatedDetail) {
      throw new NotFoundError(`Quotation with ID "${id}" was not found`);
    }

    return QuotationMapper.toResponseDto(updatedDetail);
  }

  // ─── Update Quotation Status (State Machine) ───────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: QuotationStatus
  ): Promise<QuotationResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Quotation with ID "${id}" was not found`);
    }

    const currentStatus = existing.quotation.status;

    // Validate state transitions
    if (currentStatus === 'ACCEPTED' && status !== 'ACCEPTED') {
      throw new BadRequestError('Accepted quotations are locked and cannot change status');
    }

    await this.repo.updateStatus(organizationId, id, status);

    const updated = await this.repo.findById(organizationId, id);
    return QuotationMapper.toResponseDto(updated!);
  }

  // ─── Delete Quotation ──────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Quotation with ID "${id}" was not found`);
    }

    if (existing.quotation.status === 'ACCEPTED') {
      throw new BadRequestError('Cannot delete an accepted quotation');
    }

    await this.repo.delete(organizationId, id);
  }
}
