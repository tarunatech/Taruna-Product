// ─── Customer Types ──────────────────────────────────────────────────────────
export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export interface Customer {
  id: string;
  organizationId: string;
  customerCode: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  taxNumber: string | null;
  status: CustomerStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerInput {
  customerCode: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  taxNumber?: string;
  status?: CustomerStatus;
}

export interface UpdateCustomerInput extends Partial<CreateCustomerInput> {
  id: string;
}

// ─── Quotation Types ─────────────────────────────────────────────────────────
export type QuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

export interface QuotationItemInput {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  discount?: number;
}

export interface QuotationItem extends QuotationItemInput {
  id: string;
  quotationId: string;
  organizationId: string;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: string;
}

export interface SalesCustomerSummary {
  id: string;
  customerCode: string;
  name: string;
  email: string;
  phone: string | null;
  address?: string | null;
  city?: string | null;
  taxNumber?: string | null;
}

export interface QuotationListItem {
  id: string;
  organizationId: string;
  quotationNumber: string;
  customerId: string;
  customerName?: string;
  customerCode?: string;
  status: QuotationStatus;
  issueDate: string;
  validUntil: string | null;
  subtotal: number;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Quotation extends Omit<QuotationListItem, 'itemCount'> {
  customer?: SalesCustomerSummary;
  taxAmount: number;
  discountAmount: number;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items?: QuotationItem[];
}

export interface CreateQuotationInput {
  customerId: string;
  quotationNumber?: string;
  issueDate?: string;
  validUntil?: string | null;
  currency?: string;
  notes?: string | null;
  terms?: string | null;
  items: QuotationItemInput[];
}

export interface UpdateQuotationInput {
  id: string;
  customerId?: string;
  issueDate?: string;
  validUntil?: string | null;
  currency?: string;
  notes?: string | null;
  terms?: string | null;
  items?: QuotationItemInput[];
}

// ─── Sales Order Types ───────────────────────────────────────────────────────
export type SalesOrderStatus =
  | 'DRAFT'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface SalesOrderItemInput {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  discount?: number;
  orderIndex?: number;
}

export interface SalesOrderItem extends SalesOrderItemInput {
  id: string;
  salesOrderId: string;
  organizationId: string;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: string;
}

export interface SalesOrderQuotationSummary {
  id: string;
  quotationNumber: string;
  status: string;
  totalAmount: number;
}

export interface SalesOrderListItem {
  id: string;
  organizationId: string;
  orderNumber: string;
  customerId: string;
  customerName?: string;
  customerCode?: string;
  quotationId: string | null;
  quotationNumber?: string;
  status: SalesOrderStatus;
  orderDate: string;
  deliveryDate: string | null;
  subtotal: number;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SalesOrder extends Omit<SalesOrderListItem, 'itemCount'> {
  customer?: SalesCustomerSummary;
  quotation?: SalesOrderQuotationSummary;
  taxAmount: number;
  discountAmount: number;
  shippingAddress: string | null;
  billingAddress: string | null;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items: SalesOrderItem[];
}

export interface CreateSalesOrderInput {
  customerId: string;
  quotationId?: string | null;
  orderDate?: string | null;
  deliveryDate?: string | null;
  currency?: string;
  shippingAddress?: string | null;
  billingAddress?: string | null;
  notes?: string | null;
  terms?: string | null;
  items: SalesOrderItemInput[];
}

export interface CreateOrderFromQuotationInput {
  quotationId: string;
  deliveryDate?: string | null;
  shippingAddress?: string | null;
  billingAddress?: string | null;
  notes?: string | null;
  terms?: string | null;
}

export interface UpdateSalesOrderInput {
  id: string;
  customerId?: string;
  deliveryDate?: string | null;
  currency?: string;
  shippingAddress?: string | null;
  billingAddress?: string | null;
  notes?: string | null;
  terms?: string | null;
  items?: SalesOrderItemInput[];
}

// ─── Invoice Types ───────────────────────────────────────────────────────────
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE' | 'CANCELLED';

export interface InvoiceItemInput {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  discount?: number;
  orderIndex?: number;
}

export interface InvoiceItem extends InvoiceItemInput {
  id: string;
  invoiceId: string;
  organizationId: string;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: string;
}

export interface InvoiceSalesOrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
}

export interface InvoiceListItem {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  customerId: string;
  customerName?: string;
  customerCode?: string;
  salesOrderId: string | null;
  salesOrderNumber?: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  subtotal: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice extends Omit<InvoiceListItem, 'itemCount'> {
  customer?: SalesCustomerSummary;
  salesOrder?: InvoiceSalesOrderSummary;
  taxAmount: number;
  discountAmount: number;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items: InvoiceItem[];
}

export interface CreateInvoiceInput {
  customerId: string;
  salesOrderId?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  currency?: string;
  notes?: string | null;
  terms?: string | null;
  items: InvoiceItemInput[];
}

export interface CreateInvoiceFromOrderInput {
  salesOrderId: string;
  dueDate?: string | null;
  notes?: string | null;
  terms?: string | null;
}

export interface UpdateInvoiceInput {
  id: string;
  customerId?: string;
  dueDate?: string | null;
  currency?: string;
  notes?: string | null;
  terms?: string | null;
  items?: InvoiceItemInput[];
}

export interface RecordInvoicePaymentInput {
  amountPaid: number;
  paymentDate?: string | null;
  notes?: string | null;
}

// ─── Payment Types ───────────────────────────────────────────────────────────
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE' | 'UPI';
export type PaymentStatus = 'COMPLETED' | 'FAILED' | 'REFUNDED' | 'VOIDED';

export interface PaymentInvoiceSummary {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
}

export interface PaymentListItem {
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
  paymentDate: string;
  reference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Payment extends PaymentListItem {
  invoice?: PaymentInvoiceSummary;
  customer?: SalesCustomerSummary;
  notes: string | null;
  createdById: string | null;
}

export interface CreatePaymentInput {
  invoiceId: string;
  paymentMethod: PaymentMethod;
  amount: number;
  currency?: string;
  paymentDate?: string | null;
  reference?: string | null;
  notes?: string | null;
}

export interface UpdatePaymentStatusInput {
  status: 'REFUNDED' | 'VOIDED';
  notes?: string | null;
}

// ─── Sales Dashboard Summary ─────────────────────────────────────────────────
export type SalesSummarySectionAvailability =
  | 'available'
  | 'workspace_restricted'
  | 'module_disabled'
  | 'permission_denied';

export interface SalesSummarySection<T> {
  availability: SalesSummarySectionAvailability;
  isAccessible: boolean;
  metrics: T | null;
}

export interface SalesInvoicedCurrencySummary {
  currency: string;
  totalAmount: number;
  invoiceCount: number;
}

export interface SalesOutstandingCurrencySummary {
  currency: string;
  amountDue: number;
  invoiceCount: number;
}

export interface SalesPaymentsCurrencySummary {
  currency: string;
  amountReceived: number;
  paymentCount: number;
}

export interface SalesDashboardSummaryDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: string;
  moduleAccessible: boolean;
  sections: {
    customers: SalesSummarySection<{ totalCustomers: number }>;
    quotations: SalesSummarySection<{
      totalQuotations: number;
      acceptedQuotations: number;
      statusDistribution: Record<string, number>;
    }>;
    orders: SalesSummarySection<{
      totalOrders: number;
      openOrders: number;
      statusDistribution: Record<string, number>;
    }>;
    invoices: SalesSummarySection<{
      totalInvoices: number;
      unpaidInvoicesCount: number;
      invoicedInvoicesCount: number;
      hasMixedInvoicedCurrencies: boolean;
      totalInvoicedAmount: number | null;
      totalInvoicedByCurrency: SalesInvoicedCurrencySummary[];
      hasMixedOutstandingCurrencies: boolean;
      outstandingAmount: number | null;
      outstandingByCurrency: SalesOutstandingCurrencySummary[];
    }>;
    payments: SalesSummarySection<{
      totalPayments: number;
      completedPaymentsCount: number;
      hasMixedCurrencies: boolean;
      paymentsReceivedAmount: number | null;
      paymentsReceivedByCurrency: SalesPaymentsCurrencySummary[];
    }>;
  };
}
