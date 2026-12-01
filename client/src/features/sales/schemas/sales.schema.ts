import { z } from 'zod';

export const customerStatusList = ['ACTIVE', 'INACTIVE', 'BLOCKED'] as const;
export const quotationStatusList = ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED'] as const;
export const salesOrderStatusList = [
  'DRAFT',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;
export const invoiceStatusList = ['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED'] as const;
export const paymentMethodList = ['CASH', 'BANK_TRANSFER', 'CHEQUE', 'ONLINE', 'UPI'] as const;
export const paymentStatusList = ['COMPLETED', 'FAILED', 'REFUNDED', 'VOIDED'] as const;

export const customerFormSchema = z.object({
  customerCode: z.string().min(2, 'Customer code must be at least 2 characters').max(50),
  name: z.string().min(2, 'Name must be at least 2 characters').max(150),
  email: z.string().email('Invalid email address'),
  phone: z.string().max(20).optional().or(z.literal('')),
  address: z.string().max(255).optional().or(z.literal('')),
  city: z.string().max(100).optional().or(z.literal('')),
  state: z.string().max(100).optional().or(z.literal('')),
  country: z.string().max(100).optional().or(z.literal('')),
  postalCode: z.string().max(20).optional().or(z.literal('')),
  taxNumber: z.string().max(50).optional().or(z.literal('')),
  status: z.enum(customerStatusList).default('ACTIVE'),
});

export const lineItemFormSchema = z.object({
  itemDescription: z.string().min(1, 'Item description is required').max(500),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unitPrice: z.coerce.number().min(0, 'Unit price must be 0 or greater'),
  taxRate: z.coerce.number().min(0, 'Tax rate must be 0 or greater').max(100, 'Max 100%').default(0),
  discount: z.coerce.number().min(0, 'Discount must be 0 or greater').default(0),
});

export const quotationFormSchema = z.object({
  customerId: z.string().uuid('Please select a valid customer'),
  quotationNumber: z.string().max(50).optional().or(z.literal('')),
  issueDate: z.string().optional().or(z.literal('')),
  validUntil: z.string().optional().or(z.literal('')),
  currency: z.string().min(3).max(5).default('USD'),
  notes: z.string().max(1000).optional().or(z.literal('')),
  terms: z.string().max(1000).optional().or(z.literal('')),
  items: z.array(lineItemFormSchema).min(1, 'At least one line item is required'),
});

export const salesOrderFormSchema = z.object({
  customerId: z.string().uuid('Please select a valid customer'),
  quotationId: z.string().uuid().optional().or(z.literal('')),
  orderDate: z.string().optional().or(z.literal('')),
  deliveryDate: z.string().optional().or(z.literal('')),
  currency: z.string().length(3, 'Currency must be 3 letters (e.g. USD)').default('USD'),
  shippingAddress: z.string().max(500).optional().or(z.literal('')),
  billingAddress: z.string().max(500).optional().or(z.literal('')),
  notes: z.string().max(2000).optional().or(z.literal('')),
  terms: z.string().max(2000).optional().or(z.literal('')),
  items: z.array(lineItemFormSchema).min(1, 'Sales order must contain at least one line item'),
});

export const invoiceFormSchema = z.object({
  customerId: z.string().uuid('Please select a valid customer'),
  salesOrderId: z.string().uuid().optional().or(z.literal('')),
  issueDate: z.string().optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
  currency: z.string().length(3, 'Currency must be 3 letters (e.g. USD)').default('USD'),
  notes: z.string().max(2000).optional().or(z.literal('')),
  terms: z.string().max(2000).optional().or(z.literal('')),
  items: z.array(lineItemFormSchema).min(1, 'Invoice must contain at least one line item'),
});

export const paymentFormSchema = z.object({
  invoiceId: z.string().uuid('Please select a valid invoice'),
  paymentMethod: z.enum(paymentMethodList),
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  currency: z.string().length(3, 'Currency must be 3 letters (e.g. USD)').default('USD'),
  paymentDate: z.string().optional().or(z.literal('')),
  reference: z.string().max(500).optional().or(z.literal('')),
  notes: z.string().max(1000).optional().or(z.literal('')),
});
