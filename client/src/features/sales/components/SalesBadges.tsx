import React from 'react';
import { Badge } from '@/components/ui/Badge';
import {
  CustomerStatus,
  QuotationStatus,
  SalesOrderStatus,
  InvoiceStatus,
  PaymentStatus,
  PaymentMethod,
} from '../types/sales.types';

export const CustomerStatusBadge: React.FC<{ status: CustomerStatus }> = ({ status }) => {
  switch (status) {
    case 'ACTIVE':
      return <Badge variant="success">Active</Badge>;
    case 'INACTIVE':
      return <Badge variant="neutral">Inactive</Badge>;
    case 'BLOCKED':
      return <Badge variant="danger">Blocked</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const QuotationStatusBadge: React.FC<{ status: QuotationStatus }> = ({ status }) => {
  switch (status) {
    case 'DRAFT':
      return <Badge variant="neutral">Draft</Badge>;
    case 'SENT':
      return <Badge variant="primary">Sent</Badge>;
    case 'ACCEPTED':
      return <Badge variant="success">Accepted</Badge>;
    case 'REJECTED':
      return <Badge variant="danger">Rejected</Badge>;
    case 'EXPIRED':
      return <Badge variant="warning">Expired</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const SalesOrderStatusBadge: React.FC<{ status: SalesOrderStatus }> = ({ status }) => {
  switch (status) {
    case 'DRAFT':
      return <Badge variant="neutral">Draft</Badge>;
    case 'CONFIRMED':
      return <Badge variant="primary">Confirmed</Badge>;
    case 'PROCESSING':
      return <Badge variant="warning">Processing</Badge>;
    case 'SHIPPED':
      return <Badge variant="primary">Shipped</Badge>;
    case 'DELIVERED':
      return <Badge variant="success">Delivered</Badge>;
    case 'CANCELLED':
      return <Badge variant="danger">Cancelled</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const InvoiceStatusBadge: React.FC<{ status: InvoiceStatus }> = ({ status }) => {
  switch (status) {
    case 'DRAFT':
      return <Badge variant="neutral">Draft</Badge>;
    case 'SENT':
      return <Badge variant="primary">Sent</Badge>;
    case 'PAID':
      return <Badge variant="success">Paid</Badge>;
    case 'OVERDUE':
      return <Badge variant="danger">Overdue</Badge>;
    case 'CANCELLED':
      return <Badge variant="neutral">Cancelled</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  switch (status) {
    case 'COMPLETED':
      return <Badge variant="success">Completed</Badge>;
    case 'FAILED':
      return <Badge variant="danger">Failed</Badge>;
    case 'REFUNDED':
      return <Badge variant="warning">Refunded</Badge>;
    case 'VOIDED':
      return <Badge variant="neutral">Voided</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const PaymentMethodBadge: React.FC<{ method: PaymentMethod }> = ({ method }) => {
  const labels: Record<PaymentMethod, string> = {
    CASH: 'Cash',
    BANK_TRANSFER: 'Bank Transfer',
    CHEQUE: 'Cheque',
    ONLINE: 'Online',
    UPI: 'UPI',
  };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.2rem 0.55rem',
        borderRadius: '6px',
        fontSize: '0.75rem',
        fontWeight: 500,
        backgroundColor: 'var(--bg-card)',
        color: 'var(--text-secondary)',
        border: '1px solid var(--border-color)',
      }}
    >
      {labels[method] || method}
    </span>
  );
};
