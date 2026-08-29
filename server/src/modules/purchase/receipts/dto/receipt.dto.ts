import { z } from 'zod';
import {
  createReceiptSchema,
  updateReceiptSchema,
  receiptQuerySchema,
  receiptItemSchema,
} from '../validators/receipt.validator';
import { SupplierResponseDto } from '../../suppliers/dto/supplier.dto';

// Inferred request types from Zod schemas
export type CreateReceiptDto = z.infer<typeof createReceiptSchema>;
export type UpdateReceiptDto = z.infer<typeof updateReceiptSchema>;
export type ReceiptQueryDto = z.infer<typeof receiptQuerySchema>;
export type ReceiptItemInputDto = z.infer<typeof receiptItemSchema>;

// Line item response shape
export interface ReceiptItemResponseDto {
  id: string;
  receiptId: string;
  itemDescription: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitPrice: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: Date;
}

// Full detail response
export interface ReceiptResponseDto {
  id: string;
  organizationId: string;
  receiptNumber: string;
  supplierId: string;
  supplier: Pick<SupplierResponseDto, 'id' | 'name' | 'supplierCode' | 'email'> | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: string;
  receiptDate: Date;
  totalAmount: number;
  currency: string;
  notes: string | null;
  createdById: string | null;
  items: ReceiptItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}

// List response (without items)
export interface ReceiptListResponseDto {
  id: string;
  organizationId: string;
  receiptNumber: string;
  supplierId: string;
  supplierName: string | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: string;
  receiptDate: Date;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
