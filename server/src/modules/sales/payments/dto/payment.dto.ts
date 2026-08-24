import { z } from 'zod';
import {
  createPaymentSchema,
  updatePaymentStatusSchema,
  paymentQuerySchema,
} from '../validators/payment.validator';
import { PaymentMethod, PaymentStatus } from '../types/payment.types';

// ─── Request DTO Types (inferred from Zod) ───────────────────────────────────
export type CreatePaymentDto = z.infer<typeof createPaymentSchema>;
export type UpdatePaymentStatusDto = z.infer<typeof updatePaymentStatusSchema>;
export type PaymentQueryDto = z.infer<typeof paymentQuerySchema>;

// ─── Embedded Invoice Summary ────────────────────────────────────────────────
export interface PaymentInvoiceSummaryDto {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
}

// ─── Embedded Customer Summary ────────────────────────────────────────────────
export interface PaymentCustomerSummaryDto {
  id: string;
  customerCode: string;
  name: string;
  email: string;
  phone: string | null;
}

// ─── Full Payment Detail Response DTO ─────────────────────────────────────────
export interface PaymentResponseDto {
  id: string;
  organizationId: string;
  paymentNumber: string;
  invoiceId: string;
  invoice?: PaymentInvoiceSummaryDto;
  customerId: string;
  customer?: PaymentCustomerSummaryDto;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  currency: string;
  paymentDate: Date;
  reference: string | null;
  notes: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Compact List Response DTO ────────────────────────────────────────────────
export interface PaymentListResponseDto {
  id: string;
  organizationId: string;
  paymentNumber: string;
  invoiceId: string;
  invoiceNumber?: string;
  customerId: string;
  customerName?: string;
  customerCode?: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  currency: string;
  paymentDate: Date;
  reference: string | null;
  createdAt: Date;
  updatedAt: Date;
}
