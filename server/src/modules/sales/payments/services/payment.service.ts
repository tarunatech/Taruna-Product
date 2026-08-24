import { PaymentRepository } from '../repositories/payment.repository';
import { InvoiceRepository } from '../../invoices/repositories/invoice.repository';
import {
  CreatePaymentDto,
  UpdatePaymentStatusDto,
  PaymentQueryDto,
  PaymentResponseDto,
  PaymentListResponseDto,
} from '../dto/payment.dto';
import { PaymentStatus } from '../types/payment.types';
import { PaymentMapper } from '../mappers/payment.mapper';
import {
  NotFoundError,
  BadRequestError,
} from '../../../../common/errors/HttpErrors';
import { PaginatedResult } from '../../../../common/types/common.types';

export class PaymentService {
  constructor(
    private repo: PaymentRepository = new PaymentRepository(),
    private invoiceRepo: InvoiceRepository = new InvoiceRepository()
  ) {}

  // ─── List Payments with Filtering & Pagination ─────────────────────────────
  async getAll(
    organizationId: string,
    query: PaymentQueryDto
  ): Promise<PaginatedResult<PaymentListResponseDto>> {
    const { items, total } = await this.repo.findAll(organizationId, query);
    const page = query.page || 1;
    const limit = query.limit || 10;

    return {
      items: PaymentMapper.toListResponseDtoList(items),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ─── Get Single Payment by ID ───────────────────────────────────────────────
  async getById(organizationId: string, id: string): Promise<PaymentResponseDto> {
    const result = await this.repo.findById(organizationId, id);
    if (!result) {
      throw new NotFoundError(`Payment with ID "${id}" was not found`);
    }
    return PaymentMapper.toResponseDto(result);
  }

  // ─── Get All Payments for a Specific Invoice ───────────────────────────────
  async getByInvoice(
    organizationId: string,
    invoiceId: string
  ): Promise<PaymentListResponseDto[]> {
    const invoiceDetail = await this.invoiceRepo.findById(organizationId, invoiceId);
    if (!invoiceDetail) {
      throw new NotFoundError(`Invoice with ID "${invoiceId}" was not found`);
    }

    const rows = await this.repo.findByInvoiceId(organizationId, invoiceId);
    return PaymentMapper.toListResponseDtoList(rows);
  }

  // ─── Record New Payment (Immutable Creation) ───────────────────────────────
  async create(
    organizationId: string,
    data: CreatePaymentDto,
    userId?: string
  ): Promise<PaymentResponseDto> {
    // 1. Verify invoice exists
    const invoiceDetail = await this.invoiceRepo.findById(organizationId, data.invoiceId);
    if (!invoiceDetail) {
      throw new NotFoundError(`Invoice with ID "${data.invoiceId}" was not found`);
    }

    const { invoice } = invoiceDetail;

    // 2. Guard: Cannot record payment on a cancelled invoice
    if (invoice.status === 'CANCELLED') {
      throw new BadRequestError(
        `Cannot record payment for invoice "${invoice.invoiceNumber}" because it is cancelled.`
      );
    }

    // 3. Guard: Cannot overpay
    const currentDue = Number(invoice.amountDue);
    if (currentDue <= 0) {
      throw new BadRequestError(
        `Invoice "${invoice.invoiceNumber}" is already fully paid.`
      );
    }

    if (data.amount > currentDue) {
      throw new BadRequestError(
        `Payment amount (${data.amount}) exceeds the remaining balance (${currentDue}) on invoice "${invoice.invoiceNumber}".`
      );
    }

    // 4. Generate sequential payment number
    const paymentNumber = await this.repo.generateNextNumber(organizationId);

    // 5. Save payment and cascade to invoice balance in a single transaction
    const createdDetail = await this.repo.create(organizationId, {
      organizationId,
      paymentNumber,
      invoiceId: invoice.id,
      customerId: invoice.customerId,
      paymentMethod: data.paymentMethod,
      status: 'COMPLETED',
      amount: data.amount,
      currency: data.currency || invoice.currency || 'USD',
      paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
      reference: data.reference ?? null,
      notes: data.notes ?? null,
      createdById: userId || null,
    });

    return PaymentMapper.toResponseDto(createdDetail);
  }

  // ─── Void or Refund Payment (Reverse Invoice Balance) ──────────────────────
  async voidOrRefund(
    organizationId: string,
    id: string,
    data: UpdatePaymentStatusDto
  ): Promise<PaymentResponseDto> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Payment with ID "${id}" was not found`);
    }

    const { payment } = existing;

    // Only COMPLETED payments can be voided or refunded
    if (payment.status !== 'COMPLETED') {
      throw new BadRequestError(
        `Cannot ${data.status.toLowerCase()} payment "${payment.paymentNumber}" because it is currently "${payment.status}". Only COMPLETED payments can be refunded or voided.`
      );
    }

    const updatedDetail = await this.repo.updateStatus(
      organizationId,
      id,
      data.status as PaymentStatus,
      data.notes
    );

    if (!updatedDetail) {
      throw new NotFoundError(`Payment with ID "${id}" was not found`);
    }

    return PaymentMapper.toResponseDto(updatedDetail);
  }

  // ─── Delete Payment (FAILED or VOIDED only) ─────────────────────────────────
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await this.repo.findById(organizationId, id);
    if (!existing) {
      throw new NotFoundError(`Payment with ID "${id}" was not found`);
    }

    if (existing.payment.status !== 'FAILED' && existing.payment.status !== 'VOIDED') {
      throw new BadRequestError(
        `Cannot delete payment in "${existing.payment.status}" status. Only FAILED or VOIDED payments can be deleted.`
      );
    }

    await this.repo.delete(organizationId, id);
  }
}
