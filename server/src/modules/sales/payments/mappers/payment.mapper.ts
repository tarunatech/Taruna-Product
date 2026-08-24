import { PaymentEntity } from '../../../../database/schema/payments';
import { InvoiceEntity } from '../../../../database/schema/invoices';
import { CustomerEntity } from '../../../../database/schema/customers';
import {
  PaymentResponseDto,
  PaymentListResponseDto,
  PaymentInvoiceSummaryDto,
  PaymentCustomerSummaryDto,
} from '../dto/payment.dto';
import {
  PaymentDetailResult,
  PaymentWithRelationsRow,
} from '../repositories/payment.repository';

export class PaymentMapper {
  // ─── Map Invoice Summary ───────────────────────────────────────────────────
  static toInvoiceSummaryDto(
    invoice: InvoiceEntity | null
  ): PaymentInvoiceSummaryDto | undefined {
    if (!invoice) return undefined;
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      totalAmount: Number(invoice.totalAmount),
      amountPaid: Number(invoice.amountPaid),
      amountDue: Number(invoice.amountDue),
    };
  }

  // ─── Map Customer Summary ──────────────────────────────────────────────────
  static toCustomerSummaryDto(
    customer: CustomerEntity | null
  ): PaymentCustomerSummaryDto | undefined {
    if (!customer) return undefined;
    return {
      id: customer.id,
      customerCode: customer.customerCode,
      name: customer.name,
      email: customer.email,
      phone: customer.phone ?? null,
    };
  }

  // ─── Map Full Detail Response ──────────────────────────────────────────────
  static toResponseDto(detail: PaymentDetailResult): PaymentResponseDto {
    const { payment, invoice, customer } = detail;
    return {
      id: payment.id,
      organizationId: payment.organizationId,
      paymentNumber: payment.paymentNumber,
      invoiceId: payment.invoiceId,
      invoice: this.toInvoiceSummaryDto(invoice),
      customerId: payment.customerId,
      customer: this.toCustomerSummaryDto(customer),
      paymentMethod: payment.paymentMethod,
      status: payment.status,
      amount: Number(payment.amount),
      currency: payment.currency,
      paymentDate: payment.paymentDate,
      reference: payment.reference ?? null,
      notes: payment.notes ?? null,
      createdById: payment.createdById ?? null,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }

  // ─── Map Compact List Row ──────────────────────────────────────────────────
  static toListResponseDto(row: PaymentWithRelationsRow): PaymentListResponseDto {
    const { payment, invoice, customer } = row;
    return {
      id: payment.id,
      organizationId: payment.organizationId,
      paymentNumber: payment.paymentNumber,
      invoiceId: payment.invoiceId,
      invoiceNumber: invoice?.invoiceNumber,
      customerId: payment.customerId,
      customerName: customer?.name,
      customerCode: customer?.customerCode,
      paymentMethod: payment.paymentMethod,
      status: payment.status,
      amount: Number(payment.amount),
      currency: payment.currency,
      paymentDate: payment.paymentDate,
      reference: payment.reference ?? null,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }

  // ─── Map Array of List Rows ────────────────────────────────────────────────
  static toListResponseDtoList(rows: PaymentWithRelationsRow[]): PaymentListResponseDto[] {
    return rows.map((r) => this.toListResponseDto(r));
  }
}
