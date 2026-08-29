import { z } from 'zod';
import {
  createQuotationSchema,
  updateQuotationSchema,
  updateQuotationStatusSchema,
  quotationQuerySchema,
  quotationItemSchema,
} from '../validators/quotation.validator';

// Inferred request types from Zod schemas
export type CreateQuotationDto = z.infer<typeof createQuotationSchema>;
export type UpdateQuotationDto = z.infer<typeof updateQuotationSchema>;
export type UpdateQuotationStatusDto = z.infer<typeof updateQuotationStatusSchema>;
export type QuotationQueryDto = z.infer<typeof quotationQuerySchema>;
export type QuotationItemInputDto = z.infer<typeof quotationItemSchema>;

// Line item response shape
export interface QuotationItemResponseDto {
  id: string;
  quotationId: string;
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

// Connected customer summary embedded in quotation responses
export interface QuotationCustomerSummaryDto {
  id: string;
  customerCode: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  taxNumber: string | null;
}

// Detailed quotation response (Header + Customer + Items)
export interface QuotationResponseDto {
  id: string;
  organizationId: string;
  quotationNumber: string;
  customerId: string;
  customer?: QuotationCustomerSummaryDto;
  status: string;
  issueDate: Date;
  validUntil: Date | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items?: QuotationItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}

// Compact quotation response for list views
export interface QuotationListResponseDto {
  id: string;
  organizationId: string;
  quotationNumber: string;
  customerId: string;
  customerName?: string;
  customerCode?: string;
  status: string;
  issueDate: Date;
  validUntil: Date | null;
  subtotal: number;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
