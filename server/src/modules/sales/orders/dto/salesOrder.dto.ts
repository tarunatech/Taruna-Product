import { z } from 'zod';
import {
  createSalesOrderSchema,
  createFromQuotationSchema,
  updateSalesOrderSchema,
  updateSalesOrderStatusSchema,
  salesOrderQuerySchema,
  salesOrderItemSchema,
} from '../validators/salesOrder.validator';
import { SalesOrderStatus } from '../types/salesOrder.types';

// Request DTO Types inferred from Zod Schemas
export type CreateSalesOrderDto = z.infer<typeof createSalesOrderSchema>;
export type CreateFromQuotationDto = z.infer<typeof createFromQuotationSchema>;
export type UpdateSalesOrderDto = z.infer<typeof updateSalesOrderSchema>;
export type UpdateSalesOrderStatusDto = z.infer<typeof updateSalesOrderStatusSchema>;
export type SalesOrderQueryDto = z.infer<typeof salesOrderQuerySchema>;
export type SalesOrderItemInputDto = z.infer<typeof salesOrderItemSchema>;

// Line Item Response DTO
export interface SalesOrderItemResponseDto {
  id: string;
  salesOrderId: string;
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

// Connected Customer Summary DTO
export interface SalesOrderCustomerSummaryDto {
  id: string;
  customerCode: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  taxNumber: string | null;
}

// Connected Quotation Reference DTO
export interface SalesOrderQuotationSummaryDto {
  id: string;
  quotationNumber: string;
  status: string;
  totalAmount: number;
}

// Detailed Sales Order Response DTO
export interface SalesOrderResponseDto {
  id: string;
  organizationId: string;
  orderNumber: string;
  customerId: string;
  customer?: SalesOrderCustomerSummaryDto;
  quotationId: string | null;
  quotation?: SalesOrderQuotationSummaryDto;
  status: SalesOrderStatus;
  orderDate: Date;
  deliveryDate: Date | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  shippingAddress: string | null;
  billingAddress: string | null;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items: SalesOrderItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}

// High-Performance Compact List Response DTO
export interface SalesOrderListResponseDto {
  id: string;
  organizationId: string;
  orderNumber: string;
  customerId: string;
  customerName?: string;
  customerCode?: string;
  quotationId: string | null;
  quotationNumber?: string;
  status: SalesOrderStatus;
  orderDate: Date;
  deliveryDate: Date | null;
  subtotal: number;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
