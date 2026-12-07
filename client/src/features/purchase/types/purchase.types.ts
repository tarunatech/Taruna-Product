// ─── Enums ────────────────────────────────────────────────────────────────────

export type SupplierStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
export type PurchaseRequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'CONVERTED'
  | 'CANCELLED';
export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'SENT'
  | 'ACKNOWLEDGED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CANCELLED';
export type ReceiptStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
export type SupplierBillStatus = 'DRAFT' | 'RECEIVED' | 'PAID' | 'OVERDUE' | 'CANCELLED';
export type SupplierBillPaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE' | 'UPI';

// ─── Shared Summaries & Line Items ────────────────────────────────────────────

export interface PurchaseSupplierSummary {
  id: string;
  name: string;
  supplierCode: string;
  email: string;
}

export interface PurchaseLineItemInput {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  orderIndex?: number;
}

export interface PurchaseLineItem {
  id: string;
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: string;
}

// ─── Suppliers ────────────────────────────────────────────────────────────────

export interface Supplier {
  id: string;
  organizationId: string;
  supplierCode: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  taxNumber: string | null;
  bankDetails: string | null;
  status: SupplierStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierInput {
  supplierCode: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  taxNumber?: string;
  bankDetails?: string;
  status?: SupplierStatus;
}

export interface UpdateSupplierInput extends Partial<CreateSupplierInput> {
  id: string;
}

// ─── Purchase Requests ────────────────────────────────────────────────────────

export interface PurchaseRequestListItem {
  id: string;
  organizationId: string;
  requestNumber: string;
  supplierId: string | null;
  supplierName: string | null;
  status: PurchaseRequestStatus;
  requestDate: string;
  requiredBy: string | null;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseRequestDetail {
  id: string;
  organizationId: string;
  requestNumber: string;
  supplierId: string | null;
  supplier: PurchaseSupplierSummary | null;
  status: PurchaseRequestStatus;
  requestDate: string;
  requiredBy: string | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  notes: string | null;
  createdById: string | null;
  approvedById: string | null;
  items: PurchaseLineItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreatePurchaseRequestInput {
  supplierId?: string | null;
  requestDate?: string | null;
  requiredBy?: string | null;
  currency?: string;
  notes?: string | null;
  items: PurchaseLineItemInput[];
}

export interface UpdatePurchaseRequestInput {
  id: string;
  supplierId?: string | null;
  requiredBy?: string | null;
  currency?: string;
  notes?: string | null;
  items?: PurchaseLineItemInput[];
}

// ─── Purchase Orders ──────────────────────────────────────────────────────────

export interface PurchaseOrderListItem {
  id: string;
  organizationId: string;
  orderNumber: string;
  supplierId: string;
  supplierName: string | null;
  purchaseRequestId: string | null;
  purchaseRequestNumber: string | null;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDelivery: string | null;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderDetail {
  id: string;
  organizationId: string;
  orderNumber: string;
  supplierId: string;
  supplier: PurchaseSupplierSummary | null;
  purchaseRequestId: string | null;
  purchaseRequestNumber: string | null;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDelivery: string | null;
  deliveryAddress: string | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  notes: string | null;
  terms: string | null;
  createdById: string | null;
  items: PurchaseLineItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreatePurchaseOrderInput {
  supplierId: string;
  purchaseRequestId?: string | null;
  orderDate?: string | null;
  expectedDelivery?: string | null;
  deliveryAddress?: string | null;
  currency?: string;
  notes?: string | null;
  terms?: string | null;
  items: PurchaseLineItemInput[];
}

export interface UpdatePurchaseOrderInput {
  id: string;
  supplierId?: string;
  expectedDelivery?: string | null;
  deliveryAddress?: string | null;
  currency?: string;
  notes?: string | null;
  terms?: string | null;
  items?: PurchaseLineItemInput[];
}

// ─── Goods Receipts (GRN) ─────────────────────────────────────────────────────

export interface ReceiptItemInput {
  itemDescription: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitPrice: number;
  orderIndex?: number;
}

export interface ReceiptItem {
  id: string;
  receiptId: string;
  itemDescription: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitPrice: number;
  lineTotal: number;
  orderIndex: number;
  createdAt: string;
}

export interface ReceiptListItem {
  id: string;
  organizationId: string;
  receiptNumber: string;
  supplierId: string;
  supplierName: string | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: ReceiptStatus;
  receiptDate: string;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptDetail {
  id: string;
  organizationId: string;
  receiptNumber: string;
  supplierId: string;
  supplier: PurchaseSupplierSummary | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: ReceiptStatus;
  receiptDate: string;
  totalAmount: number;
  currency: string;
  notes: string | null;
  createdById: string | null;
  items: ReceiptItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateReceiptInput {
  supplierId: string;
  purchaseOrderId?: string | null;
  receiptDate?: string | null;
  currency?: string;
  notes?: string | null;
  items: ReceiptItemInput[];
}

export interface UpdateReceiptInput {
  id: string;
  supplierId?: string;
  receiptDate?: string | null;
  currency?: string;
  notes?: string | null;
  items?: ReceiptItemInput[];
}

// ─── Supplier Bills ───────────────────────────────────────────────────────────

export interface SupplierBillListItem {
  id: string;
  organizationId: string;
  billNumber: string;
  supplierId: string;
  supplierName: string | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: SupplierBillStatus;
  billDate: string;
  dueDate: string | null;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierBillDetail {
  id: string;
  organizationId: string;
  billNumber: string;
  supplierId: string;
  supplier: PurchaseSupplierSummary | null;
  purchaseOrderId: string | null;
  purchaseOrderNumber: string | null;
  status: SupplierBillStatus;
  billDate: string;
  dueDate: string | null;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  paymentMethod: SupplierBillPaymentMethod | null;
  paymentReference: string | null;
  notes: string | null;
  createdById: string | null;
  items: PurchaseLineItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierBillInput {
  supplierId: string;
  purchaseOrderId?: string | null;
  billDate?: string | null;
  dueDate?: string | null;
  currency?: string;
  notes?: string | null;
  items: PurchaseLineItemInput[];
}

export interface UpdateSupplierBillInput {
  id: string;
  supplierId?: string;
  dueDate?: string | null;
  currency?: string;
  notes?: string | null;
  items?: PurchaseLineItemInput[];
}

export interface RecordBillPaymentInput {
  id: string;
  amountPaid: number;
  paymentMethod: SupplierBillPaymentMethod;
  paymentReference?: string;
}

// ─── Purchase Dashboard Summary ──────────────────────────────────────────────
export type PurchaseSummarySectionAvailability =
  | 'available'
  | 'workspace_restricted'
  | 'module_disabled'
  | 'permission_denied';

export interface PurchaseSummarySection<T> {
  availability: PurchaseSummarySectionAvailability;
  isAccessible: boolean;
  metrics: T | null;
}

export interface PurchasePayableCurrencySummary {
  currency: string;
  amountDue: number;
  billCount: number;
}

export interface PurchaseDashboardSummaryDto {
  organizationId: string;
  enforcementEnabled: boolean;
  workspaceAccessible: boolean;
  effectiveStatus: string;
  moduleAccessible: boolean;
  sections: {
    suppliers: PurchaseSummarySection<{ totalSuppliers: number }>;
    requests: PurchaseSummarySection<{ totalRequests: number; submittedRequests: number }>;
    orders: PurchaseSummarySection<{
      totalOrders: number;
      openOrders: number;
      statusDistribution: Record<string, number>;
    }>;
    receipts: PurchaseSummarySection<{ totalReceipts: number; confirmedReceipts: number }>;
    bills: PurchaseSummarySection<{
      totalBills: number;
      unpaidBillsCount: number;
      hasMixedOutstandingCurrencies: boolean;
      outstandingPayableAmount: number | null;
      outstandingByCurrency: PurchasePayableCurrencySummary[];
      overdueBillsCount: number;
      hasMixedOverdueCurrencies: boolean;
      overduePayableAmount: number | null;
      overdueByCurrency: PurchasePayableCurrencySummary[];
    }>;
  };
}
