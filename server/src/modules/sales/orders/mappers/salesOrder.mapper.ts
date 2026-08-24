import { SalesOrderEntity, SalesOrderItemEntity } from '../../../../database/schema/salesOrders';
import { CustomerEntity } from '../../../../database/schema/customers';
import { QuotationEntity } from '../../../../database/schema/quotations';
import {
  SalesOrderResponseDto,
  SalesOrderListResponseDto,
  SalesOrderItemResponseDto,
  SalesOrderCustomerSummaryDto,
  SalesOrderQuotationSummaryDto,
} from '../dto/salesOrder.dto';
import { SalesOrderDetailResult, SalesOrderWithRelationsRow } from '../repositories/salesOrder.repository';

export class SalesOrderMapper {
  // Map single line item
  static toItemResponseDto(item: SalesOrderItemEntity): SalesOrderItemResponseDto {
    return {
      id: item.id,
      salesOrderId: item.salesOrderId,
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

  // Map customer summary
  static toCustomerSummaryDto(
    customer: CustomerEntity | null
  ): SalesOrderCustomerSummaryDto | undefined {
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

  // Map quotation summary
  static toQuotationSummaryDto(
    quotation: QuotationEntity | null
  ): SalesOrderQuotationSummaryDto | undefined {
    if (!quotation) return undefined;
    return {
      id: quotation.id,
      quotationNumber: quotation.quotationNumber,
      status: quotation.status,
      totalAmount: Number(quotation.totalAmount),
    };
  }

  // Map full detailed sales order (Header + Customer + Quotation + Items)
  static toResponseDto(detail: SalesOrderDetailResult): SalesOrderResponseDto {
    const { salesOrder, customer, quotation, items } = detail;
    return {
      id: salesOrder.id,
      organizationId: salesOrder.organizationId,
      orderNumber: salesOrder.orderNumber,
      customerId: salesOrder.customerId,
      customer: this.toCustomerSummaryDto(customer),
      quotationId: salesOrder.quotationId ?? null,
      quotation: this.toQuotationSummaryDto(quotation),
      status: salesOrder.status,
      orderDate: salesOrder.orderDate,
      deliveryDate: salesOrder.deliveryDate ?? null,
      subtotal: Number(salesOrder.subtotal),
      taxAmount: Number(salesOrder.taxAmount),
      discountAmount: Number(salesOrder.discountAmount),
      totalAmount: Number(salesOrder.totalAmount),
      currency: salesOrder.currency,
      shippingAddress: salesOrder.shippingAddress ?? null,
      billingAddress: salesOrder.billingAddress ?? null,
      notes: salesOrder.notes ?? null,
      terms: salesOrder.terms ?? null,
      createdById: salesOrder.createdById ?? null,
      items: items.map((item) => this.toItemResponseDto(item)),
      createdAt: salesOrder.createdAt,
      updatedAt: salesOrder.updatedAt,
    };
  }

  // Map list view row
  static toListResponseDto(row: SalesOrderWithRelationsRow): SalesOrderListResponseDto {
    const { salesOrder, customer, quotation, itemCount } = row;
    return {
      id: salesOrder.id,
      organizationId: salesOrder.organizationId,
      orderNumber: salesOrder.orderNumber,
      customerId: salesOrder.customerId,
      customerName: customer?.name,
      customerCode: customer?.customerCode,
      quotationId: salesOrder.quotationId ?? null,
      quotationNumber: quotation?.quotationNumber,
      status: salesOrder.status,
      orderDate: salesOrder.orderDate,
      deliveryDate: salesOrder.deliveryDate ?? null,
      subtotal: Number(salesOrder.subtotal),
      totalAmount: Number(salesOrder.totalAmount),
      currency: salesOrder.currency,
      itemCount,
      createdAt: salesOrder.createdAt,
      updatedAt: salesOrder.updatedAt,
    };
  }

  // Map array of list rows
  static toListResponseDtoList(
    rows: SalesOrderWithRelationsRow[]
  ): SalesOrderListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
