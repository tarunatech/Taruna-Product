import { InvoiceEntity, InvoiceItemEntity } from '../../../../database/schema/invoices';
import { CustomerEntity } from '../../../../database/schema/customers';
import { SalesOrderEntity } from '../../../../database/schema/salesOrders';
import {
  InvoiceResponseDto,
  InvoiceListResponseDto,
  InvoiceItemResponseDto,
  InvoiceCustomerSummaryDto,
  InvoiceSalesOrderSummaryDto,
} from '../dto/invoice.dto';
import { InvoiceDetailResult, InvoiceWithRelationsRow } from '../repositories/invoice.repository';

export class InvoiceMapper {
  // ─── Map single line item ────────────────────────────────────────────────────
  static toItemResponseDto(item: InvoiceItemEntity): InvoiceItemResponseDto {
    return {
      id: item.id,
      invoiceId: item.invoiceId,
      organizationId: item.organizationId,
      itemDescription: item.itemDescription,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      taxRate: Number(item.taxRate),
      discount: Number(item.discount),
      lineTotal: Number(item.lineTotal),
      orderIndex: item.orderIndex,
      createdAt: item.createdAt,
    };
  }

  // ─── Map customer summary ────────────────────────────────────────────────────
  static toCustomerSummaryDto(
    customer: CustomerEntity | null
  ): InvoiceCustomerSummaryDto | undefined {
    if (!customer) return undefined;
    return {
      id: customer.id,
      customerCode: customer.customerCode,
      name: customer.name,
      email: customer.email,
      phone: customer.phone ?? null,
      address: customer.address ?? null,
      city: customer.city ?? null,
      taxNumber: customer.taxNumber ?? null,
    };
  }

  // ─── Map sales order summary ─────────────────────────────────────────────────
  static toSalesOrderSummaryDto(
    salesOrder: SalesOrderEntity | null
  ): InvoiceSalesOrderSummaryDto | undefined {
    if (!salesOrder) return undefined;
    return {
      id: salesOrder.id,
      orderNumber: salesOrder.orderNumber,
      status: salesOrder.status,
      totalAmount: Number(salesOrder.totalAmount),
    };
  }

  // ─── Map full detail ─────────────────────────────────────────────────────────
  static toResponseDto(detail: InvoiceDetailResult): InvoiceResponseDto {
    const { invoice, customer, salesOrder, items } = detail;
    return {
      id: invoice.id,
      organizationId: invoice.organizationId,
      invoiceNumber: invoice.invoiceNumber,
      customerId: invoice.customerId,
      customer: this.toCustomerSummaryDto(customer),
      salesOrderId: invoice.salesOrderId ?? null,
      salesOrder: this.toSalesOrderSummaryDto(salesOrder),
      status: invoice.status,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate ?? null,
      subtotal: Number(invoice.subtotal),
      taxAmount: Number(invoice.taxAmount),
      discountAmount: Number(invoice.discountAmount),
      totalAmount: Number(invoice.totalAmount),
      amountPaid: Number(invoice.amountPaid),
      amountDue: Number(invoice.amountDue),
      currency: invoice.currency,
      notes: invoice.notes ?? null,
      terms: invoice.terms ?? null,
      createdById: invoice.createdById ?? null,
      items: items.map((item) => this.toItemResponseDto(item)),
      createdAt: invoice.createdAt,
      updatedAt: invoice.updatedAt,
    };
  }

  // ─── Map compact list row ────────────────────────────────────────────────────
  static toListResponseDto(row: InvoiceWithRelationsRow): InvoiceListResponseDto {
    const { invoice, customer, salesOrder, itemCount } = row;
    return {
      id: invoice.id,
      organizationId: invoice.organizationId,
      invoiceNumber: invoice.invoiceNumber,
      customerId: invoice.customerId,
      customerName: customer?.name,
      customerCode: customer?.customerCode,
      salesOrderId: invoice.salesOrderId ?? null,
      salesOrderNumber: salesOrder?.orderNumber,
      status: invoice.status,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate ?? null,
      subtotal: Number(invoice.subtotal),
      totalAmount: Number(invoice.totalAmount),
      amountPaid: Number(invoice.amountPaid),
      amountDue: Number(invoice.amountDue),
      currency: invoice.currency,
      itemCount,
      createdAt: invoice.createdAt,
      updatedAt: invoice.updatedAt,
    };
  }

  // ─── Map array of list rows ──────────────────────────────────────────────────
  static toListResponseDtoList(rows: InvoiceWithRelationsRow[]): InvoiceListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
