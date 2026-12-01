import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { usePurchaseOrders } from '../hooks/usePurchaseOrders';
import { useSuppliers } from '../hooks/useSuppliers';
import { usePurchaseRequests } from '../hooks/usePurchaseRequests';
import { purchaseOrdersApi } from '../api/purchaseOrdersApi';
import {
  PurchaseOrderListItem,
  PurchaseOrderDetail,
  PurchaseOrderStatus,
  CreatePurchaseOrderInput,
} from '../types/purchase.types';
import { PurchaseOrderStatusBadge } from '../components/PurchaseBadges';
import { PurchaseOrderModal } from '../components/PurchaseOrderModal';
import { purchaseOrderStatusList } from '../schemas/purchase.schema';
import { formatPurchaseDate, formatPurchaseCurrency } from '../utils/formatters';

export const PurchaseOrdersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PurchaseOrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewSuppliers = hasPermission('purchase.supplier.view');
  const canViewRequests = hasPermission('purchase.request.view');

  const {
    data: ordersData,
    isLoading,
    isError,
    error,
    createPurchaseOrder,
    isCreating,
    updatePurchaseOrder,
    isUpdating,
    updatePurchaseOrderStatus,
    isUpdatingStatus,
    deletePurchaseOrder,
    isDeleting,
  } = usePurchaseOrders({
    search: search || undefined,
    status: statusFilter || undefined,
    page,
    limit,
  });

  const { data: suppliersData } = useSuppliers(
    { page: 1, limit: 100 },
    { enabled: canViewSuppliers }
  );
  const { data: requestsData } = usePurchaseRequests(
    { page: 1, limit: 100 },
    { enabled: canViewRequests }
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrderDetail | null>(null);
  const [viewingOrder, setViewingOrder] = useState<PurchaseOrderDetail | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<PurchaseOrderListItem | null>(null);

  const handleOpenView = async (id: string) => {
    const detail = await purchaseOrdersApi.getById(id);
    setViewingOrder(detail);
  };

  const handleOpenEdit = async (id: string) => {
    const detail = await purchaseOrdersApi.getById(id);
    setEditingOrder(detail);
    setIsModalOpen(true);
  };

  const handleSave = async (data: CreatePurchaseOrderInput) => {
    if (editingOrder) {
      const { purchaseRequestId: _pr, ...updatePayload } = data;
      await updatePurchaseOrder({ id: editingOrder.id, ...updatePayload });
    } else {
      await createPurchaseOrder(data);
    }
  };

  const handleStatusChange = async (id: string, status: PurchaseOrderStatus) => {
    const updated = await updatePurchaseOrderStatus({ id, status });
    if (viewingOrder?.id === id) setViewingOrder(updated);
  };

  const handleDelete = async () => {
    if (!deletingOrder) return;
    await deletePurchaseOrder(deletingOrder.id);
    setDeletingOrder(null);
  };

  const columns: Column<PurchaseOrderListItem>[] = [
    {
      header: 'Order #',
      render: (o) => (
        <span
          onClick={() => handleOpenView(o.id)}
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
        >
          {o.orderNumber}
        </span>
      ),
      width: '130px',
    },
    {
      header: 'Supplier',
      render: (o) => o.supplierName || '—',
    },
    {
      header: 'Source PR',
      render: (o) => o.purchaseRequestNumber || '—',
      width: '120px',
    },
    {
      header: 'Order Date',
      render: (o) => formatPurchaseDate(o.orderDate),
      width: '120px',
    },
    {
      header: 'Expected',
      render: (o) => formatPurchaseDate(o.expectedDelivery),
      width: '120px',
    },
    {
      header: 'Total',
      render: (o) => (
        <span style={{ fontWeight: 600 }}>{formatPurchaseCurrency(o.totalAmount, o.currency)}</span>
      ),
      width: '130px',
    },
    {
      header: 'Status',
      render: (o) => <PurchaseOrderStatusBadge status={o.status} />,
      width: '130px',
    },
    {
      header: 'Actions',
      render: (o) => (
        <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Order" onClick={() => handleOpenView(o.id)}>
            <Eye size={14} />
          </Button>
          {o.status !== 'RECEIVED' && o.status !== 'CANCELLED' && (
            <RequirePermission permission="purchase.order.update">
              <Button
                variant="ghost"
                size="sm"
                title="Edit Order"
                onClick={() => handleOpenEdit(o.id)}
              >
                <Edit2 size={14} />
              </Button>
            </RequirePermission>
          )}
          {(o.status === 'DRAFT' || o.status === 'CANCELLED') && (
            <RequirePermission permission="purchase.order.delete">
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
      width: '130px',
    },
  ];

  const orders = ordersData?.items || [];
  const pagination = ordersData?.pagination;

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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Purchase Orders</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Issue supplier purchase orders, track deliveries, and manage order lifecycle.
          </p>
        </div>
        <RequirePermission permission="purchase.order.create">
          <Button
            onClick={() => {
              setEditingOrder(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            New Purchase Order
          </Button>
        </RequirePermission>
      </div>

      {/* Filters */}
      <Card style={{ padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.85rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              placeholder="Search by order number..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                width: '100%',
                padding: '0.55rem 0.85rem 0.55rem 2.3rem',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.88rem',
                outline: 'none',
              }}
            />
          </div>

          <select
            style={selectStyle}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as PurchaseOrderStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {purchaseOrderStatusList.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isError && (
        <Card style={{ padding: '1rem', borderColor: 'var(--danger)' }}>
          <div style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load purchase orders'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={orders}
        isLoading={isLoading}
        emptyMessage="No purchase orders found."
      />

      {pagination && pagination.total > 0 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.85rem',
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            Showing {(pagination.page - 1) * pagination.limit + 1}–
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}{' '}
            orders
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <PurchaseOrderModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingOrder(null);
        }}
        onSubmit={handleSave}
        order={editingOrder}
        suppliers={suppliersData?.items || []}
        purchaseRequests={requestsData?.items || []}
        isLoading={isCreating || isUpdating}
      />

      {/* Detail & Status Workflow Modal */}
      <Modal
        isOpen={!!viewingOrder}
        onClose={() => setViewingOrder(null)}
        title={viewingOrder ? `Purchase Order ${viewingOrder.orderNumber}` : 'Order Details'}
        maxWidth="720px"
      >
        {viewingOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <PurchaseOrderStatusBadge status={viewingOrder.status} />
              {viewingOrder.status !== 'RECEIVED' && viewingOrder.status !== 'CANCELLED' && (
                <RequirePermission permission="purchase.order.update">
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Status:</span>
                    <select
                      style={selectStyle}
                      value={viewingOrder.status}
                      disabled={isUpdatingStatus}
                      onChange={(e) =>
                        handleStatusChange(viewingOrder.id, e.target.value as PurchaseOrderStatus)
                      }
                    >
                      {purchaseOrderStatusList.map((s) => (
                        <option key={s} value={s}>
                          {s.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </RequirePermission>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Supplier</div>
                <div style={{ fontWeight: 600 }}>{viewingOrder.supplier?.name || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Order Date</div>
                <div>{formatPurchaseDate(viewingOrder.orderDate)}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Expected Delivery</div>
                <div>{formatPurchaseDate(viewingOrder.expectedDelivery)}</div>
              </div>
            </div>

            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'left' }}>Item</th>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Qty</th>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Unit Price</th>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {viewingOrder.items.map((it) => (
                    <tr key={it.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{it.itemDescription}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>{it.quantity}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>
                        {formatPurchaseCurrency(it.unitPrice, viewingOrder.currency)}
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatPurchaseCurrency(it.lineTotal, viewingOrder.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1.5rem' }}>
              <span>Subtotal: {formatPurchaseCurrency(viewingOrder.subtotal, viewingOrder.currency)}</span>
              <span>Tax: {formatPurchaseCurrency(viewingOrder.taxAmount, viewingOrder.currency)}</span>
              <strong>Total: {formatPurchaseCurrency(viewingOrder.totalAmount, viewingOrder.currency)}</strong>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={!!deletingOrder}
        onClose={() => setDeletingOrder(null)}
        title="Delete Purchase Order"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingOrder?.orderNumber}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingOrder(null)}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
