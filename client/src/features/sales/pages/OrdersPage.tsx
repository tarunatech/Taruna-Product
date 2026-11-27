import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2, FileText } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useOrders, useOrderDetail } from '../hooks/useOrders';
import { useCustomers } from '../hooks/useCustomers';
import {
  CreateSalesOrderInput,
  SalesOrderListItem,
  SalesOrderStatus,
} from '../types/sales.types';
import { SalesOrderStatusBadge } from '../components/SalesBadges';
import { SalesOrderModal } from '../components/SalesOrderModal';
import { salesOrderStatusList } from '../schemas/sales.schema';
import { formatSalesCurrency, formatSalesDate } from '../utils/formatters';

const INVOICABLE_STATUSES: SalesOrderStatus[] = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

export const OrdersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SalesOrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: ordersData,
    isLoading,
    isError,
    error,
    createOrder,
    isCreating,
    updateOrder,
    isUpdating,
    updateOrderStatus,
    isUpdatingStatus,
    convertToInvoice,
    isConvertingToInvoice,
    deleteOrder,
    isDeleting,
  } = useOrders({
    search: search || undefined,
    status: statusFilter || undefined,
    page,
    limit,
  });

  const { data: customersData } = useCustomers({ limit: 100 });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [viewingId, setViewingId] = useState<string>('');
  const [deletingOrder, setDeletingOrder] = useState<SalesOrderListItem | null>(null);
  const [invoicingOrder, setInvoicingOrder] = useState<SalesOrderListItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: editingOrder } = useOrderDetail(editingId);
  const { data: viewingOrder, isLoading: isLoadingDetail } = useOrderDetail(viewingId);

  const handleSave = async (data: CreateSalesOrderInput) => {
    if (editingId) {
      await updateOrder({ id: editingId, ...data });
    } else {
      await createOrder(data);
    }
  };

  const handleStatusChange = async (id: string, status: SalesOrderStatus) => {
    setActionError(null);
    try {
      await updateOrderStatus({ id, status });
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to update order status');
    }
  };

  const handleConvertToInvoice = async () => {
    if (!invoicingOrder) return;
    setActionError(null);
    try {
      await convertToInvoice({ salesOrderId: invoicingOrder.id });
      setInvoicingOrder(null);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to generate invoice from order');
      setInvoicingOrder(null);
    }
  };

  const handleDelete = async () => {
    if (!deletingOrder) return;
    setActionError(null);
    try {
      await deleteOrder(deletingOrder.id);
      setDeletingOrder(null);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to delete sales order');
      setDeletingOrder(null);
    }
  };

  const columns: Column<SalesOrderListItem>[] = [
    {
      header: 'Order #',
      render: (o) => (
        <span
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
          onClick={() => setViewingId(o.id)}
        >
          {o.orderNumber}
        </span>
      ),
      width: '135px',
    },
    {
      header: 'Customer',
      render: (o) => (
        <div>
          <div style={{ fontWeight: 500 }}>{o.customerName || '—'}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {o.quotationNumber ? `From ${o.quotationNumber}` : o.customerCode || ''}
          </div>
        </div>
      ),
    },
    {
      header: 'Order Date',
      render: (o) => formatSalesDate(o.orderDate),
      width: '120px',
    },
    {
      header: 'Delivery Date',
      render: (o) => formatSalesDate(o.deliveryDate),
      width: '120px',
    },
    {
      header: 'Total',
      render: (o) => (
        <span style={{ fontWeight: 600 }}>{formatSalesCurrency(o.totalAmount, o.currency)}</span>
      ),
      width: '125px',
    },
    {
      header: 'Status',
      render: (o) => <SalesOrderStatusBadge status={o.status} />,
      width: '120px',
    },
    {
      header: 'Actions',
      render: (o) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Details" onClick={() => setViewingId(o.id)}>
            <Eye size={14} />
          </Button>

          {INVOICABLE_STATUSES.includes(o.status) && (
            <RequirePermission permission="sales.invoice.create">
              <Button
                variant="outline"
                size="sm"
                title="Generate Invoice"
                onClick={() => setInvoicingOrder(o)}
              >
                <FileText size={13} /> Invoice
              </Button>
            </RequirePermission>
          )}

          {o.status !== 'CANCELLED' && o.status !== 'DELIVERED' && (
            <RequirePermission permission="sales.order.update">
              <Button
                variant="ghost"
                size="sm"
                title="Edit Order"
                onClick={() => {
                  setEditingId(o.id);
                  setIsModalOpen(true);
                }}
              >
                <Edit2 size={14} />
              </Button>
            </RequirePermission>
          )}

          {(o.status === 'DRAFT' || o.status === 'CANCELLED') && (
            <RequirePermission permission="sales.order.delete">
              <Button
                variant="ghost"
                size="sm"
                title="Delete Order"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeletingOrder(o)}
              >
                <Trash2 size={14} />
              </Button>
            </RequirePermission>
          )}
        </div>
      ),
      width: '230px',
    },
  ];

  const orders = ordersData?.items || [];
  const pagination = ordersData?.pagination;
  const customers = customersData?.items || [];

  const selectStyle: React.CSSProperties = {
    padding: '0.55rem 0.85rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.88rem',
    outline: 'none',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Sales Orders
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Manage confirmed customer orders, fulfillment tracking, and invoice generation.
          </p>
        </div>

        <RequirePermission permission="sales.order.create">
          <Button
            onClick={() => {
              setEditingId('');
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> New Sales Order
          </Button>
        </RequirePermission>
      </div>

      {actionError && (
        <div
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.88rem',
          }}
        >
          {actionError}
        </div>
      )}

      {/* Filters */}
      <Card style={{ padding: '0.9rem 1.1rem' }}>
        <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={15}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search by order # or customer..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                width: '100%',
                padding: '0.55rem 0.85rem 0.55rem 2.2rem',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.88rem',
                outline: 'none',
              }}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as SalesOrderStatus | '');
              setPage(1);
            }}
            style={selectStyle}
          >
            <option value="">All Statuses</option>
            {salesOrderStatusList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load sales orders: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={orders}
            isLoading={isLoading}
            emptyMessage="No sales orders found."
          />

          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Modal */}
      <SalesOrderModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingId('');
        }}
        onSubmit={handleSave}
        order={editingId ? editingOrder || null : null}
        customers={customers}
        isLoading={isCreating || isUpdating}
      />

      {/* View Detail Modal */}
      <Modal
        isOpen={!!viewingId}
        onClose={() => setViewingId('')}
        title={viewingOrder ? `Sales Order ${viewingOrder.orderNumber}` : 'Sales Order Details'}
        maxWidth="740px"
      >
        {isLoadingDetail || !viewingOrder ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading sales order details...
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <SalesOrderStatusBadge status={viewingOrder.status} />

              {viewingOrder.status !== 'CANCELLED' && (
                <RequirePermission permission="sales.order.update">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Update status:</span>
                    <select
                      value={viewingOrder.status}
                      disabled={isUpdatingStatus}
                      onChange={(e) =>
                        handleStatusChange(viewingOrder.id, e.target.value as SalesOrderStatus)
                      }
                      style={{ ...selectStyle, padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
                    >
                      {salesOrderStatusList.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </RequirePermission>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Customer</div>
                <div style={{ fontWeight: 600 }}>
                  {viewingOrder.customer?.name || viewingOrder.customerName || '—'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Order Date</div>
                <div>{formatSalesDate(viewingOrder.orderDate)}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Delivery Date</div>
                <div>{formatSalesDate(viewingOrder.deliveryDate)}</div>
              </div>
            </div>

            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'left' }}>Item</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Qty</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Unit Price</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Tax %</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Discount</th>
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewingOrder.items || []).map((item) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.55rem 0.75rem' }}>{item.itemDescription}</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>{item.quantity}</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>
                        {formatSalesCurrency(item.unitPrice, viewingOrder.currency)}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>{item.taxRate}%</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>
                        {formatSalesCurrency(item.discount, viewingOrder.currency)}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatSalesCurrency(item.lineTotal, viewingOrder.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1.5rem', fontSize: '0.88rem' }}>
              <span>Subtotal: <strong>{formatSalesCurrency(viewingOrder.subtotal, viewingOrder.currency)}</strong></span>
              <span>Discount: <strong>-{formatSalesCurrency(viewingOrder.discountAmount, viewingOrder.currency)}</strong></span>
              <span>Tax: <strong>{formatSalesCurrency(viewingOrder.taxAmount, viewingOrder.currency)}</strong></span>
              <span style={{ fontSize: '1rem' }}>
                Total: <strong>{formatSalesCurrency(viewingOrder.totalAmount, viewingOrder.currency)}</strong>
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setViewingId('')}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Generate Invoice Confirmation Modal */}
      <Modal
        isOpen={!!invoicingOrder}
        onClose={() => setInvoicingOrder(null)}
        title="Generate Invoice from Order"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Generate a draft invoice from sales order <strong>{invoicingOrder?.orderNumber}</strong>?
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setInvoicingOrder(null)}>
            Cancel
          </Button>
          <Button isLoading={isConvertingToInvoice} onClick={handleConvertToInvoice}>
            Generate Invoice
          </Button>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingOrder}
        onClose={() => setDeletingOrder(null)}
        title="Delete Sales Order"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Are you sure you want to delete sales order <strong>{deletingOrder?.orderNumber}</strong>?
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setDeletingOrder(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Delete Order
          </Button>
        </div>
      </Modal>
    </div>
  );
};
