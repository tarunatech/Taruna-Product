import { z } from 'zod';
import type {
  SupplierStatus,
  PurchaseRequestStatus,
  PurchaseOrderStatus,
  ReceiptStatus,
  SupplierBillStatus,
  SupplierBillPaymentMethod,
} from '../types/purchase.types';

export const supplierStatusList: SupplierStatus[] = ['ACTIVE', 'INACTIVE', 'BLOCKED'];
export const purchaseRequestStatusList: PurchaseRequestStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
  'CONVERTED',
  'CANCELLED',
];
export const purchaseOrderStatusList: PurchaseOrderStatus[] = [
  'DRAFT',
  'SENT',
  'ACKNOWLEDGED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CANCELLED',
];
export const receiptStatusList: ReceiptStatus[] = ['DRAFT', 'CONFIRMED', 'CANCELLED'];
export const supplierBillStatusList: SupplierBillStatus[] = [
  'DRAFT',
  'RECEIVED',
  'PAID',
  'OVERDUE',
  'CANCELLED',
];
export const billPaymentMethodList: SupplierBillPaymentMethod[] = [
  'CASH',
  'BANK_TRANSFER',
  'CHEQUE',
  'ONLINE',
  'UPI',
];

export const supplierFormSchema = z.object({
  supplierCode: z.string().min(2, 'Supplier code must be at least 2 characters').max(50),
  name: z.string().min(2, 'Name must be at least 2 characters').max(150),
  email: z.string().email('Invalid email address'),
  phone: z.string().max(20).optional().or(z.literal('')),
  address: z.string().max(255).optional().or(z.literal('')),
  city: z.string().max(100).optional().or(z.literal('')),
  state: z.string().max(100).optional().or(z.literal('')),
  country: z.string().max(100).optional().or(z.literal('')),
  postalCode: z.string().max(20).optional().or(z.literal('')),
  taxNumber: z.string().max(50).optional().or(z.literal('')),
  bankDetails: z.string().max(500).optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE', 'BLOCKED']),
});

export const purchaseLineItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price must be 0 or greater'),
  taxRate: z.number().nonnegative().max(100),
  discount: z.number().nonnegative(),
});

export const purchaseRequestFormSchema = z.object({
  supplierId: z.string().uuid('Invalid supplier').optional().or(z.literal('')),
  requiredBy: z.string().optional().or(z.literal('')),
  currency: z.string().length(3, 'Currency must be 3 letters (e.g. USD)').default('USD'),
  notes: z.string().max(2000).optional().or(z.literal('')),
  items: z.array(purchaseLineItemSchema).min(1, 'At least one line item is required'),
});

export const purchaseOrderFormSchema = z.object({
  supplierId: z.string().uuid('Supplier is required'),
  purchaseRequestId: z.string().uuid('Invalid purchase request').optional().or(z.literal('')),
  expectedDelivery: z.string().optional().or(z.literal('')),
  deliveryAddress: z.string().max(500).optional().or(z.literal('')),
  currency: z.string().length(3, 'Currency must be 3 letters').default('USD'),
  notes: z.string().max(2000).optional().or(z.literal('')),
  terms: z.string().max(2000).optional().or(z.literal('')),
  items: z.array(purchaseLineItemSchema).min(1, 'At least one line item is required'),
});

export const receiptItemSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantityOrdered: z.number().nonnegative(),
  quantityReceived: z.number().positive('Quantity received must be greater than 0'),
  unitPrice: z.number().nonnegative(),
});

export const receiptFormSchema = z.object({
  supplierId: z.string().uuid('Supplier is required'),
  purchaseOrderId: z.string().uuid('Invalid purchase order').optional().or(z.literal('')),
  receiptDate: z.string().optional().or(z.literal('')),
  currency: z.string().length(3, 'Currency must be 3 letters').default('USD'),
  notes: z.string().max(2000).optional().or(z.literal('')),
  items: z.array(receiptItemSchema).min(1, 'At least one receipt item is required'),
});

export const supplierBillFormSchema = z.object({
  supplierId: z.string().uuid('Supplier is required'),
  purchaseOrderId: z.string().uuid('Invalid purchase order').optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
  currency: z.string().length(3, 'Currency must be 3 letters').default('USD'),
  notes: z.string().max(2000).optional().or(z.literal('')),
  items: z.array(purchaseLineItemSchema).min(1, 'At least one bill item is required'),
});

export const recordBillPaymentSchema = z.object({
  amountPaid: z.number().positive('Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'ONLINE', 'UPI']),
  paymentReference: z.string().max(100).optional().or(z.literal('')),
});
