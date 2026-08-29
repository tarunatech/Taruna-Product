import { InvoiceRepository } from '../repositories/invoice.repository';
import { CustomerRepository } from '../../customers/repositories/customer.repository';
import { SalesOrderRepository } from '../../orders/repositories/salesOrder.repository';
import {
  CreateInvoiceDto,
  CreateFromSalesOrderDto,
  UpdateInvoiceDto,
  RecordPaymentDto,
  InvoiceQueryDto,
  InvoiceResponseDto,
  InvoiceListResponseDto,
  InvoiceItemInputDto,
} from '../dto/invoice.dto';
import { InvoiceStatus, CalculatedInvoiceTotals } from '../types/invoice.types';
import { InvoiceMapper } from '../mappers/invoice.mapper';
import { NotFoundError, BadRequestError } from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class InvoiceService {
  constructor(
    private repo: InvoiceRepository = new InvoiceRepository(),
    private customerRepo: CustomerRepository = new CustomerRepository(),
    private salesOrderRepo: SalesOrderRepository = new SalesOrderRepository()
  ) {}

  // ─── Financial Calculation Engine ──────────────────────────────────────────
  private calculateTotals(items: InvoiceItemInputDto[]): CalculatedInvoiceTotals {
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

  // ─── List Invoices ──────────────────────────────────────────────────────────
  async getAll(
    organizationId: string,
    query: InvoiceQueryDto
  ): Promise<PaginatedResult<InvoiceListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: InvoiceMapper.toListResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── Get Single Invoice (with Customer, Sales Order & Items) ───────────────
  async getById(organizationId: string, id: string): Promise<InvoiceResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Invoice with ID "${id}" was not found`);
    }
    return InvoiceMapper.toResponseDto(result);
  }

  // ─── Create Invoice (Direct) ───────────────────────────────────────────────
  async create(
    organizationId: string,
    data: CreateInvoiceDto,
    userId?: string
  ): Promise<InvoiceResponseDto> {
    // 1. Verify customer exists in this organization
    const customer = await this.customerRepo.findById(organizationId, data.customerId);
    if (!customer) {
      throw new NotFoundError(
        `Customer with ID "${data.customerId}" was not found in this organization`
      );
    }

    // 2. If salesOrderId supplied, verify it exists
    if (data.salesOrderId) {
      const order = await this.salesOrderRepo.findById(organizationId, data.salesOrderId);
      if (!order) {
        throw new NotFoundError(
          `Sales order with ID "${data.salesOrderId}" was not found in this organization`
        );
      }
    }

    // 3. Generate sequential invoice number
    const invoiceNumber = await this.repo.generateNextNumber(organizationId);

    // 4. Compute accurate financial totals
    const calculated = this.calculateTotals(data.items);

    // 5. Save invoice + items in a transaction
    const createdDetail = await this.repo.create(
      organizationId,
      {
        organizationId,
        invoiceNumber,
        customerId: data.customerId,
        salesOrderId: data.salesOrderId ?? null,
        status: 'DRAFT',
        issueDate: data.issueDate ? new Date(data.issueDate) : new Date(),
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        amountPaid: 0,
        amountDue: calculated.totalAmount,
        currency: data.currency || 'USD',
        notes: data.notes ?? null,
        terms: data.terms ?? null,
        createdById: userId || null,
      },
      calculated.items
    );

    return InvoiceMapper.toResponseDto(createdDetail);
  }

  // ─── Create Invoice From Sales Order (1-Click Conversion) ──────────────────
  async createFromSalesOrder(
    organizationId: string,
    data: CreateFromSalesOrderDto,
    userId?: string
  ): Promise<InvoiceResponseDto> {
    // 1. Fetch sales order with line items
    const orderDetail = await this.salesOrderRepo.findById(organizationId, data.salesOrderId);
    if (!orderDetail) {
      throw new NotFoundError(`Sales order with ID "${data.salesOrderId}" was not found`);
    }

    const { salesOrder, items } = orderDetail;

    // 2. Guard: Only confirmed/processing/shipped orders can be invoiced
    const invoicableStatuses = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
    if (!invoicableStatuses.includes(salesOrder.status)) {
      throw new BadRequestError(
        `Cannot invoice sales order "${salesOrder.orderNumber}" because it is currently "${salesOrder.status}". ` +
        `Only CONFIRMED, PROCESSING, SHIPPED, or DELIVERED orders can be invoiced.`
      );
    }

    // 3. Guard: Must have line items
    if (!items || items.length === 0) {
      throw new BadRequestError(
        `Sales order "${salesOrder.orderNumber}" has no line items to invoice.`
      );
    }

    // 4. Generate sequential invoice number
    const invoiceNumber = await this.repo.generateNextNumber(organizationId);

    // 5. Map line items from sales order
    const invoiceItems: InvoiceItemInputDto[] = items.map((item) => ({
      itemDescription: item.itemDescription,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      taxRate: Number(item.taxRate),
      discount: Number(item.discount),
      orderIndex: item.orderIndex,
    }));

    const calculated = this.calculateTotals(invoiceItems);

    // 6. Create draft invoice linked to the sales order
    const createdDetail = await this.repo.create(
      organizationId,
      {
        organizationId,
        invoiceNumber,
        customerId: salesOrder.customerId,
        salesOrderId: salesOrder.id,
        status: 'DRAFT',
        issueDate: new Date(),
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        subtotal: calculated.subtotal,
        taxAmount: calculated.taxAmount,
        discountAmount: calculated.discountAmount,
        totalAmount: calculated.totalAmount,
        amountPaid: 0,
        amountDue: calculated.totalAmount,
        currency: salesOrder.currency,
        notes: data.notes ?? salesOrder.notes ?? null,
        terms: data.terms ?? salesOrder.terms ?? null,
        createdById: userId || null,
      },
      calculated.items
    );

    return InvoiceMapper.toResponseDto(createdDetail);
  }

  // ─── Update Invoice ─────────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    data: UpdateInvoiceDto
  ): Promise<InvoiceResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Invoice with ID "${id}" was not found`);
    }

    // Guard: Only DRAFT invoices can be edited
    if (existing.invoice.status !== 'DRAFT') {
      throw new BadRequestError(
        `Cannot modify invoice "${existing.invoice.invoiceNumber}" because it is already ${existing.invoice.status.toLowerCase()}. Only DRAFT invoices can be edited.`
      );
    }

    // If customer is changing, verify new customer exists
    if (data.customerId && data.customerId !== existing.invoice.customerId) {
      const customer = await this.customerRepo.findById(organizationId, data.customerId);
      if (!customer) {
        throw new NotFoundError(
          `Customer with ID "${data.customerId}" was not found in this organization`
        );
      }
    }

    let updateFields: Record<string, any> = {
      ...(data.customerId ? { customerId: data.customerId } : {}),
      ...(data.dueDate !== undefined
        ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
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
        amountDue: calculated.totalAmount - Number(existing.invoice.amountPaid),
      };
      itemsToUpdate = calculated.items;
    }

    const updatedDetail = await this.repo.update(organizationId, id, updateFields, itemsToUpdate);
    if (!updatedDetail) {
      throw new NotFoundError(`Invoice with ID "${id}" was not found`);
    }

    return InvoiceMapper.toResponseDto(updatedDetail);
  }

  // ─── Update Invoice Status (State Machine) ──────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: InvoiceStatus
  ): Promise<InvoiceResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Invoice with ID "${id}" was not found`);
    }

    const currentStatus = existing.invoice.status;

    // Terminal state guards
    if (currentStatus === 'PAID') {
      throw new BadRequestError('Paid invoices are completed and cannot change status');
    }
    if (currentStatus === 'CANCELLED') {
      throw new BadRequestError('Cancelled invoices cannot be reopened');
    }

    // State machine transitions
    const validTransitions: Record<InvoiceStatus, InvoiceStatus[]> = {
      DRAFT: ['SENT', 'CANCELLED'],
      SENT: ['PAID', 'OVERDUE', 'CANCELLED'],
      OVERDUE: ['PAID', 'CANCELLED'],
      PAID: [],
      CANCELLED: [],
    };

    if (!validTransitions[currentStatus].includes(status)) {
      throw new BadRequestError(
        `Cannot transition invoice from "${currentStatus}" to "${status}". ` +
        `Valid transitions from ${currentStatus}: ${validTransitions[currentStatus].join(', ') || 'none'}`
      );
    }

    await this.repo.updateStatus(organizationId, id, status);

    const updated = await this.repo.findById(organizationId, id);
    return InvoiceMapper.toResponseDto(updated!);
  }

  // ─── Record Payment ─────────────────────────────────────────────────────────
  async recordPayment(
    organizationId: string,
    id: string,
    data: RecordPaymentDto
  ): Promise<InvoiceResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Invoice with ID "${id}" was not found`);
    }

    const { invoice } = existing;

    // Cannot record payment on cancelled invoices
    if (invoice.status === 'CANCELLED') {
      throw new BadRequestError('Cannot record payment on a cancelled invoice');
    }

    // Cannot overpay
    if (Number(invoice.amountDue) <= 0) {
      throw new BadRequestError(
        `Invoice "${invoice.invoiceNumber}" is already fully paid`
      );
    }

    const updated = await this.repo.recordPayment(organizationId, id, data.amountPaid);
    if (!updated) {
      throw new NotFoundError(`Invoice with ID "${id}" was not found`);
    }

    const updatedDetail = await this.repo.findById(organizationId, id);
    return InvoiceMapper.toResponseDto(updatedDetail!);
  }

  // ─── Delete Invoice ─────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Invoice with ID "${id}" was not found`);
    }

    // Only DRAFT or CANCELLED invoices can be deleted
    if (
      existing.invoice.status !== 'DRAFT' &&
      existing.invoice.status !== 'CANCELLED'
    ) {
      throw new BadRequestError(
        `Cannot delete invoice in "${existing.invoice.status}" status. Please cancel the invoice first.`
      );
    }

    await this.repo.delete(organizationId, id);
  }
}
