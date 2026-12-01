import React from 'react';
import { Badge } from '@/components/ui/Badge';
import type {
  SupplierStatus,
  PurchaseRequestStatus,
  PurchaseOrderStatus,
  ReceiptStatus,
  SupplierBillStatus,
} from '../types/purchase.types';

export const SupplierStatusBadge: React.FC<{ status: SupplierStatus }> = ({ status }) => {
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

export const PurchaseRequestStatusBadge: React.FC<{ status: PurchaseRequestStatus }> = ({
  status,
}) => {
  switch (status) {
    case 'DRAFT':
      return <Badge variant="neutral">Draft</Badge>;
    case 'SUBMITTED':
      return <Badge variant="primary">Submitted</Badge>;
    case 'APPROVED':
      return <Badge variant="success">Approved</Badge>;
    case 'CONVERTED':
      return <Badge variant="primary">Converted</Badge>;
    case 'REJECTED':
      return <Badge variant="danger">Rejected</Badge>;
    case 'CANCELLED':
      return <Badge variant="neutral">Cancelled</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const PurchaseOrderStatusBadge: React.FC<{ status: PurchaseOrderStatus }> = ({ status }) => {
  switch (status) {
    case 'DRAFT':
      return <Badge variant="neutral">Draft</Badge>;
    case 'SENT':
      return <Badge variant="primary">Sent</Badge>;
    case 'ACKNOWLEDGED':
      return <Badge variant="primary">Acknowledged</Badge>;
    case 'PARTIALLY_RECEIVED':
      return <Badge variant="warning">Partial</Badge>;
    case 'RECEIVED':
      return <Badge variant="success">Received</Badge>;
    case 'CANCELLED':
      return <Badge variant="danger">Cancelled</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const ReceiptStatusBadge: React.FC<{ status: ReceiptStatus }> = ({ status }) => {
  switch (status) {
    case 'DRAFT':
      return <Badge variant="neutral">Draft</Badge>;
    case 'CONFIRMED':
      return <Badge variant="success">Confirmed</Badge>;
    case 'CANCELLED':
      return <Badge variant="danger">Cancelled</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const SupplierBillStatusBadge: React.FC<{ status: SupplierBillStatus }> = ({ status }) => {
  switch (status) {
    case 'DRAFT':
      return <Badge variant="neutral">Draft</Badge>;
    case 'RECEIVED':
      return <Badge variant="primary">Received</Badge>;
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
