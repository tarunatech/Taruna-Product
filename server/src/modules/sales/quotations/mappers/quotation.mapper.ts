import { QuotationEntity, QuotationItemEntity } from '../../../../database/schema/quotations';
import { CustomerEntity } from '../../../../database/schema/customers';
import {
  QuotationResponseDto,
  QuotationListResponseDto,
  QuotationItemResponseDto,
  QuotationCustomerSummaryDto,
} from '../dto/quotation.dto';
import { QuotationDetailResult, QuotationWithCustomerRow } from '../repositories/quotation.repository';

export class QuotationMapper {
  // Map single line item
  static toItemResponseDto(item: QuotationItemEntity): QuotationItemResponseDto {
    return {
      id: item.id,
      quotationId: item.quotationId,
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
  ): QuotationCustomerSummaryDto | undefined {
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

  // Map full detailed quotation (Header + Customer + Items)
  static toResponseDto(detail: QuotationDetailResult): QuotationResponseDto {
    const { quotation, customer, items } = detail;
    return {
      id: quotation.id,
      organizationId: quotation.organizationId,
      quotationNumber: quotation.quotationNumber,
      customerId: quotation.customerId,
      customer: this.toCustomerSummaryDto(customer),
      status: quotation.status,
      issueDate: quotation.issueDate,
      validUntil: quotation.validUntil ?? null,
      subtotal: Number(quotation.subtotal),
      taxAmount: Number(quotation.taxAmount),
      discountAmount: Number(quotation.discountAmount),
      totalAmount: Number(quotation.totalAmount),
      currency: quotation.currency,
      notes: quotation.notes ?? null,
      terms: quotation.terms ?? null,
      createdById: quotation.createdById ?? null,
      items: items.map((item) => this.toItemResponseDto(item)),
      createdAt: quotation.createdAt,
      updatedAt: quotation.updatedAt,
    };
  }

  // Map list view row
  static toListResponseDto(row: QuotationWithCustomerRow): QuotationListResponseDto {
    const { quotation, customer, itemCount } = row;
    return {
      id: quotation.id,
      organizationId: quotation.organizationId,
      quotationNumber: quotation.quotationNumber,
      customerId: quotation.customerId,
      customerName: customer?.name,
      customerCode: customer?.customerCode,
      status: quotation.status,
      issueDate: quotation.issueDate,
      validUntil: quotation.validUntil ?? null,
      subtotal: Number(quotation.subtotal),
      totalAmount: Number(quotation.totalAmount),
      currency: quotation.currency,
      itemCount,
      createdAt: quotation.createdAt,
      updatedAt: quotation.updatedAt,
    };
  }

  // Map array of list rows
  static toListResponseDtoList(
    rows: QuotationWithCustomerRow[]
  ): QuotationListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
