import { z } from 'zod';
import {
  createPurchaseOrderSchema,
  updatePurchaseOrderSchema,
  purchaseOrderQuerySchema,
  purchaseOrderItemSchema,
} from '../validators/purchaseOrder.validator';
import { SupplierResponseDto } from '../../suppliers/dto/supplier.dto';

// Inferred request types from Zod schemas
export type CreatePurchaseOrderDto = z.infer<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderDto = z.infer<typeof updatePurchaseOrderSchema>;
export type PurchaseOrderQueryDto = z.infer<typeof purchaseOrderQuerySchema>;
export type PurchaseOrderItemInputDto = z.infer<typeof purchaseOrderItemSchema>;

// Line item response shape
export interface PurchaseOrderItemResponseDto {
  id: string;
  purchaseOrderId: string;
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: Date;
}

// Full detail response (with supplier, linked PR, and items)
export interface PurchaseOrderResponseDto {
  id: string;
  organizationId: string;
  orderNumber: string;
  supplierId: string;
  supplier: Pick<SupplierResponseDto, 'id' | 'name' | 'supplierCode' | 'email'> | null;
  purchaseRequestId: string | null;
  purchaseRequestNumber: string | null;
  status: string;
  orderDate: Date;
  expectedDelivery: Date | null;
  deliveryAddress: string | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items: PurchaseOrderItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}

// List response (without items)
export interface PurchaseOrderListResponseDto {
  id: string;
  organizationId: string;
  orderNumber: string;
  supplierId: string;
  supplierName: string | null;
  purchaseRequestId: string | null;
  purchaseRequestNumber: string | null;
  status: string;
  orderDate: Date;
  expectedDelivery: Date | null;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
