import { z } from 'zod';
import {
  createInvoiceSchema,
  createFromSalesOrderSchema,
  updateInvoiceSchema,
  updateInvoiceStatusSchema,
  recordPaymentSchema,
  invoiceQuerySchema,
  invoiceItemSchema,
} from '../validators/invoice.validator';
import { InvoiceStatus } from '../types/invoice.types';

// ─── Request DTO Types (inferred from Zod) ───────────────────────────────────
export type CreateInvoiceDto = z.infer<typeof createInvoiceSchema>;
export type CreateFromSalesOrderDto = z.infer<typeof createFromSalesOrderSchema>;
export type UpdateInvoiceDto = z.infer<typeof updateInvoiceSchema>;
export type UpdateInvoiceStatusDto = z.infer<typeof updateInvoiceStatusSchema>;
export type RecordPaymentDto = z.infer<typeof recordPaymentSchema>;
export type InvoiceQueryDto = z.infer<typeof invoiceQuerySchema>;
export type InvoiceItemInputDto = z.infer<typeof invoiceItemSchema>;

// ─── Line Item Response DTO ───────────────────────────────────────────────────
export interface InvoiceItemResponseDto {
  id: string;
  invoiceId: string;
  organizationId: string;
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: Date;
}

// ─── Embedded Customer Summary ────────────────────────────────────────────────
export interface InvoiceCustomerSummaryDto {
  id: string;
  customerCode: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  taxNumber: string | null;
}

// ─── Linked Sales Order Reference ─────────────────────────────────────────────
export interface InvoiceSalesOrderSummaryDto {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
}

// ─── Full Detail Response DTO ─────────────────────────────────────────────────
export interface InvoiceResponseDto {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  customerId: string;
  customer?: InvoiceCustomerSummaryDto;
  salesOrderId: string | null;
  salesOrder?: InvoiceSalesOrderSummaryDto;
  status: InvoiceStatus;
  issueDate: Date;
  dueDate: Date | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items: InvoiceItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}

// ─── Compact List Response DTO ────────────────────────────────────────────────
export interface InvoiceListResponseDto {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  customerId: string;
  customerName?: string;
  customerCode?: string;
  salesOrderId: string | null;
  salesOrderNumber?: string;
  status: InvoiceStatus;
  issueDate: Date;
  dueDate: Date | null;
  subtotal: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
