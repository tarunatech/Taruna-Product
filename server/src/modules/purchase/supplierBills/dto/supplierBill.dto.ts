import { z } from 'zod';
import {
  createSupplierBillSchema,
  updateSupplierBillSchema,
  supplierBillQuerySchema,
  supplierBillItemSchema,
  recordBillPaymentSchema,
} from '../validators/supplierBill.validator';
import { SupplierResponseDto } from '../../suppliers/dto/supplier.dto';

// Inferred request types from Zod schemas
export type CreateSupplierBillDto = z.infer<typeof createSupplierBillSchema>;
export type UpdateSupplierBillDto = z.infer<typeof updateSupplierBillSchema>;
export type SupplierBillQueryDto = z.infer<typeof supplierBillQuerySchema>;
export type SupplierBillItemInputDto = z.infer<typeof supplierBillItemSchema>;
export type RecordBillPaymentDto = z.infer<typeof recordBillPaymentSchema>;

// Line item response shape
export interface SupplierBillItemResponseDto {
  id: string;
  supplierBillId: string;
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: Date;
}

// Full detail response
export interface SupplierBillResponseDto {
  id: string;
  organizationId: string;
  billNumber: string;
  supplierId: string;
  supplier: Pick<SupplierResponseDto, 'id' | 'name' | 'supplierCode' | 'email'> | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: string;
  billDate: Date;
  dueDate: Date | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  paymentMethod: string | null;
  paymentReference: string | null;
  notes: string | null;
  createdById: string | null;
  items: SupplierBillItemResponseDto[];
  createdAt: Date;
  updatedAt: Date;
}

// List response (without items)
export interface SupplierBillListResponseDto {
  id: string;
  organizationId: string;
  billNumber: string;
  supplierId: string;
  supplierName: string | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: string;
  billDate: Date;
  dueDate: Date | null;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
