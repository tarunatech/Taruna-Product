import { z } from 'zod';
import {
  createPurchaseRequestSchema,
  updatePurchaseRequestSchema,
  purchaseRequestQuerySchema,
  purchaseRequestItemSchema,
} from '../validators/purchaseRequest.validator';
import { SupplierResponseDto } from '../../suppliers/dto/supplier.dto';

// Inferred request types from Zod schemas
export type CreatePurchaseRequestDto = z.infer<typeof createPurchaseRequestSchema>;
export type UpdatePurchaseRequestDto = z.infer<typeof updatePurchaseRequestSchema>;
export type PurchaseRequestQueryDto = z.infer<typeof purchaseRequestQuerySchema>;
export type PurchaseRequestItemInputDto = z.infer<typeof purchaseRequestItemSchema>;

// Line item response shape
export interface PurchaseRequestItemResponseDto {
  id: string;
  purchaseRequestId: string;
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: Date;
}

// Full detail response (with supplier and items)
export interface PurchaseRequestResponseDto {
  id: string;
  organizationId: string;
  requestNumber: string;
  supplierId: string | null;
  supplier: Pick<SupplierResponseDto, 'id' | 'name' | 'supplierCode' | 'email'> | null;
  status: string;
  requestDate: Date;
  requiredBy: Date | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  notes: string | null;
  createdById: string | null;
  approvedById: string | null;
  items: PurchaseRequestItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}

// List response (without items)
export interface PurchaseRequestListResponseDto {
  id: string;
  organizationId: string;
  requestNumber: string;
  supplierId: string | null;
  supplierName: string | null;
  status: string;
  requestDate: Date;
  requiredBy: Date | null;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
