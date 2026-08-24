import { SalesOrderRepository } from '../repositories/salesOrder.repository';
import { CustomerRepository } from '../../customers/repositories/customer.repository';
import { QuotationRepository } from '../../quotations/repositories/quotation.repository';
import {
  CreateSalesOrderDto,
  CreateFromQuotationDto,
  UpdateSalesOrderDto,
  SalesOrderQueryDto,
  SalesOrderResponseDto,
  SalesOrderListResponseDto,
  SalesOrderItemInputDto,
} from '../dto/salesOrder.dto';
import { SalesOrderStatus, CalculatedSalesOrderTotals } from '../types/salesOrder.types';
import { SalesOrderMapper } from '../mappers/salesOrder.mapper';
import {
  NotFoundError,
  BadRequestError,
} from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class SalesOrderService {
  constructor(
    private repo: SalesOrderRepository = new SalesOrderRepository(),
    private customerRepo: CustomerRepository = new CustomerRepository(),
    private quotationRepo: QuotationRepository = new QuotationRepository()
  ) {}

  // ─── Financial Calculation Engine ──────────────────────────────────────────
  private calculateTotals(items: SalesOrderItemInputDto[]): CalculatedSalesOrderTotals {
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

  // ─── List Sales Orders with Pagination & Filtering ─────────────────────────
  async getAll(
    organizationId: string,
    query: SalesOrderQueryDto
  ): Promise<PaginatedResult<SalesOrderListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: SalesOrderMapper.toListResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── Get Single Sales Order by ID (with Customer, Quotation & Items) ───────
  async getById(
    organizationId: string,
    id: string
  ): Promise<SalesOrderResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Sales order with ID "${id}" was not found`);
    }
    return SalesOrderMapper.toResponseDto(result);
  }

  // ─── Create Sales Order (Direct Creation) ──────────────────────────────────
  async create(
    organizationId: string,
    data: CreateSalesOrderDto,
    userId?: string
  ): Promise<SalesOrderResponseDto> {
    // 1. Verify that referenced customer exists in this organization
    const customer = await this.customerRepo.findById(organizationId, data.customerId);
    if (!customer) {
      throw new NotFoundError(
        `Customer with ID "${data.customerId}" was not found in this organization`
      );
    }

    // 2. If quotationId is supplied, verify it exists
    if (data.quotationId) {
      const quote = await this.quotationRepo.findById(organizationId, data.quotationId);
      if (!quote) {
        throw new NotFoundError(
          `Quotation with ID "${data.quotationId}" was not found in this organization`
        );
      }
    }

    // 3. Generate sequential order number
    const orderNumber = await this.repo.generateNextNumber(organizationId);

    // 4. Compute accurate financial totals
    const calculated = this.calculateTotals(data.items);

    // 5. Save order + items in database transaction
    const createdDetail = await this.repo.create(
      organizationId,
      {
        organizationId,
        orderNumber,
        customerId: data.customerId,
        quotationId: data.quotationId ?? null,
        status: 'DRAFT',
        orderDate: data.orderDate ? new Date(data.orderDate) : new Date(),
        deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : null,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        currency: data.currency || 'USD',
        shippingAddress: data.shippingAddress ?? null,
        billingAddress: data.billingAddress ?? null,
        notes: data.notes ?? null,
        terms: data.terms ?? null,
        createdById: userId || null,
      },
      calculated.items
    );

    return SalesOrderMapper.toResponseDto(createdDetail);
  }

  // ─── Create Sales Order From Accepted Quotation (1-Click Conversion) ───────
  async createFromQuotation(
    organizationId: string,
    data: CreateFromQuotationDto,
    userId?: string
  ): Promise<SalesOrderResponseDto> {
    // 1. Fetch the quotation with customer and line items
    const quoteDetail = await this.quotationRepo.findById(organizationId, data.quotationId);
    if (!quoteDetail) {
      throw new NotFoundError(`Quotation with ID "${data.quotationId}" was not found`);
    }

    const { quotation, items } = quoteDetail;

    // 2. Conversion Guard: Quotation must be in ACCEPTED state
    if (quotation.status !== 'ACCEPTED') {
      throw new BadRequestError(
        `Cannot convert quotation "${quotation.quotationNumber}" because it is currently "${quotation.status}". Only ACCEPTED quotations can be converted into sales orders.`
      );
    }

    if (!items || items.length === 0) {
      throw new BadRequestError(
        `Quotation "${quotation.quotationNumber}" has no line items to convert.`
      );
    }

    // 3. Generate sequential order number
    const orderNumber = await this.repo.generateNextNumber(organizationId);

    // 4. Map line items from quotation
    const orderItems: SalesOrderItemInputDto[] = items.map((item) => ({
      itemDescription: item.itemDescription,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      taxRate: Number(item.taxRate),
      discount: Number(item.discount),
      orderIndex: item.orderIndex,
    }));

    const calculated = this.calculateTotals(orderItems);

    // 5. Create confirmed sales order linked to the quotation
    const createdDetail = await this.repo.create(
      organizationId,
      {
        organizationId,
        orderNumber,
        customerId: quotation.customerId,
        quotationId: quotation.id,
        status: 'CONFIRMED', // Converted quotes start directly as CONFIRMED orders
        orderDate: new Date(),
        deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : null,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        currency: quotation.currency,
        shippingAddress: data.shippingAddress ?? null,
        billingAddress: data.billingAddress ?? null,
        notes: data.notes ?? quotation.notes ?? null,
        terms: data.terms ?? quotation.terms ?? null,
        createdById: userId || null,
      },
      calculated.items
    );

    return SalesOrderMapper.toResponseDto(createdDetail);
  }

  // ─── Update Sales Order ────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdateSalesOrderDto
  ): Promise<SalesOrderResponseDto> {
    // 1. Verify existence
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Sales order with ID "${id}" was not found`);
    }

    // 2. State Guard: only DRAFT or CONFIRMED orders can be edited
    if (
      existing.salesOrder.status === 'SHIPPED' ||
      existing.salesOrder.status === 'DELIVERED' ||
      existing.salesOrder.status === 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot modify sales order "${existing.salesOrder.orderNumber}" because it is already ${existing.salesOrder.status.toLowerCase()}`
      );
    }

    // 3. If customer is updated, verify new customer exists in tenant
    if (data.customerId && data.customerId !== existing.salesOrder.customerId) {
      const customer = await this.customerRepo.findById(organizationId, data.customerId);
      if (!customer) {
        throw new NotFoundError(
          `Customer with ID "${data.customerId}" was not found in this organization`
        );
      }
    }

    // 4. If items are provided, recompute totals
    let updateFields: Record<string, any> = {
      ...(data.customerId ? { customerId: data.customerId } : {}),
      ...(data.deliveryDate !== undefined
        ? { deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : null }
        : {}),
      ...(data.currency ? { currency: data.currency } : {}),
      ...(data.shippingAddress !== undefined ? { shippingAddress: data.shippingAddress } : {}),
      ...(data.billingAddress !== undefined ? { billingAddress: data.billingAddress } : {}),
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
      throw new NotFoundError(`Sales order with ID "${id}" was not found`);
    }

    return SalesOrderMapper.toResponseDto(updatedDetail);
  }

  // ─── Update Sales Order Status (State Machine) ─────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: SalesOrderStatus
  ): Promise<SalesOrderResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Sales order with ID "${id}" was not found`);
    }

    const currentStatus = existing.salesOrder.status;

    // Validate terminal states
    if (currentStatus === 'DELIVERED') {
      throw new BadRequestError('Delivered orders are completed and cannot change status');
    }
    if (currentStatus === 'CANCELLED') {
      throw new BadRequestError('Cancelled orders cannot be reopened');
    }

    await this.repo.updateStatus(organizationId, id, status);

    const updated = await this.repo.findById(organizationId, id);
    return SalesOrderMapper.toResponseDto(updated!);
  }

  // ─── Delete Sales Order ────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Sales order with ID "${id}" was not found`);
    }

    // Only DRAFT or CANCELLED orders can be deleted
    if (
      existing.salesOrder.status !== 'DRAFT' &&
      existing.salesOrder.status !== 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot delete order in "${existing.salesOrder.status}" status. Please cancel the order first.`
      );
    }

    await this.repo.delete(organizationId, id);
  }
}
