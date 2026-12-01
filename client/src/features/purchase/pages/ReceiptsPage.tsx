import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Check, X, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useReceipts } from '../hooks/useReceipts';
import { useSuppliers } from '../hooks/useSuppliers';
import { usePurchaseOrders } from '../hooks/usePurchaseOrders';
import { receiptsApi } from '../api/receiptsApi';
import {
  ReceiptListItem,
  ReceiptDetail,
  ReceiptStatus,
  CreateReceiptInput,
} from '../types/purchase.types';
import { ReceiptStatusBadge } from '../components/PurchaseBadges';
import { ReceiptModal } from '../components/ReceiptModal';
import { receiptStatusList } from '../schemas/purchase.schema';
import { formatPurchaseDate, formatPurchaseCurrency } from '../utils/formatters';

export const ReceiptsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReceiptStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewSuppliers = hasPermission('purchase.supplier.view');
  const canViewOrders = hasPermission('purchase.order.view');

  const {
    data: receiptsData,
    isLoading,
    isError,
    error,
    createReceipt,
    isCreating,
    updateReceipt,
    isUpdating,
    updateReceiptStatus,
    isUpdatingStatus,
    deleteReceipt,
    isDeleting,
  } = useReceipts({
    search: search || undefined,
    status: statusFilter || undefined,
    page,
    limit,
  });

  const { data: suppliersData } = useSuppliers(
    { page: 1, limit: 100 },
    { enabled: canViewSuppliers }
  );
  const { data: ordersData } = usePurchaseOrders(
    { page: 1, limit: 100 },
    { enabled: canViewOrders }
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<ReceiptDetail | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<ReceiptDetail | null>(null);
  const [deletingReceipt, setDeletingReceipt] = useState<ReceiptListItem | null>(null);

  const handleOpenView = async (id: string) => {
    const detail = await receiptsApi.getById(id);
    setViewingReceipt(detail);
  };

  const handleOpenEdit = async (id: string) => {
    const detail = await receiptsApi.getById(id);
    setEditingReceipt(detail);
    setIsModalOpen(true);
  };

  const handleSave = async (data: CreateReceiptInput) => {
    if (editingReceipt) {
      const { purchaseOrderId: _po, ...updatePayload } = data;
      await updateReceipt({ id: editingReceipt.id, ...updatePayload });
    } else {
      await createReceipt(data);
    }
  };

  const handleStatusChange = async (id: string, status: ReceiptStatus) => {
    await updateReceiptStatus({ id, status });
  };

  const handleDelete = async () => {
    if (!deletingReceipt) return;
    await deleteReceipt(deletingReceipt.id);
    setDeletingReceipt(null);
  };

  const columns: Column<ReceiptListItem>[] = [
    {
      header: 'Receipt #',
      render: (r) => (
        <span
          onClick={() => handleOpenView(r.id)}
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
        >
          {r.receiptNumber}
        </span>
      ),
      width: '130px',
    },
    { header: 'Supplier', render: (r) => r.supplierName || '—' },
    { header: 'PO #', render: (r) => r.purchaseOrderNumber || '—', width: '120px' },
    { header: 'Date', render: (r) => formatPurchaseDate(r.receiptDate), width: '120px' },
    { header: 'Items', render: (r) => r.itemCount, width: '80px' },
    {
      header: 'Total',
      render: (r) => (
        <span style={{ fontWeight: 600 }}>{formatPurchaseCurrency(r.totalAmount, r.currency)}</span>
      ),
      width: '130px',
    },
    { header: 'Status', render: (r) => <ReceiptStatusBadge status={r.status} />, width: '120px' },
    {
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Receipt" onClick={() => handleOpenView(r.id)}>
            <Eye size={14} />
          </Button>
          {r.status === 'DRAFT' && (
            <RequirePermission permission="purchase.receipt.update">
              <Button
                variant="ghost"
                size="sm"
                title="Confirm Receipt"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--success)' }}
                onClick={() => handleStatusChange(r.id, 'CONFIRMED')}
              >
                <Check size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                title="Cancel Receipt"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--danger)' }}
                onClick={() => handleStatusChange(r.id, 'CANCELLED')}
              >
                <X size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                title="Edit Receipt"
                onClick={() => handleOpenEdit(r.id)}
              >
                <Edit2 size={14} />
              </Button>
            </RequirePermission>
          )}
          {(r.status === 'DRAFT' || r.status === 'CANCELLED') && (
            <RequirePermission permission="purchase.receipt.delete">
              <Button
                variant="ghost"
                size="sm"
                title="Delete Receipt"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeletingReceipt(r)}
              >
                <Trash2 size={14} />
              </Button>
            </RequirePermission>
          )}
        </div>
      ),
      width: '180px',
    },
  ];

  const receipts = receiptsData?.items || [];
  const pagination = receiptsData?.pagination;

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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Goods Receipts (GRN)</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Record incoming deliveries from suppliers against purchase orders.
          </p>
        </div>
        <RequirePermission permission="purchase.receipt.create">
          <Button
            onClick={() => {
              setEditingReceipt(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            New Receipt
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
              placeholder="Search by receipt number..."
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
              setStatusFilter(e.target.value as ReceiptStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {receiptStatusList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isError && (
        <Card style={{ padding: '1rem', borderColor: 'var(--danger)' }}>
          <div style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load receipts'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={receipts}
        isLoading={isLoading}
        emptyMessage="No goods receipts found."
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
            receipts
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

      <ReceiptModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingReceipt(null);
        }}
        onSubmit={handleSave}
        receipt={editingReceipt}
        suppliers={suppliersData?.items || []}
        purchaseOrders={ordersData?.items || []}
        isLoading={isCreating || isUpdating}
      />

      {/* Detail Modal */}
      <Modal
        isOpen={!!viewingReceipt}
        onClose={() => setViewingReceipt(null)}
        title={viewingReceipt ? `Goods Receipt ${viewingReceipt.receiptNumber}` : 'Receipt Details'}
        maxWidth="680px"
      >
        {viewingReceipt && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Status</div>
                <ReceiptStatusBadge status={viewingReceipt.status} />
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Supplier</div>
                <div>{viewingReceipt.supplier?.name || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Receipt Date</div>
                <div>{formatPurchaseDate(viewingReceipt.receiptDate)}</div>
              </div>
            </div>

            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'left' }}>Item</th>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Ordered</th>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Received</th>
                    <th style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {viewingReceipt.items.map((it) => (
                    <tr key={it.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{it.itemDescription}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>{it.quantityOrdered}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>{it.quantityReceived}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatPurchaseCurrency(it.lineTotal, viewingReceipt.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ textAlign: 'right', fontWeight: 600 }}>
              Total Value: {formatPurchaseCurrency(viewingReceipt.totalAmount, viewingReceipt.currency)}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={!!deletingReceipt}
        onClose={() => setDeletingReceipt(null)}
        title="Delete Goods Receipt"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingReceipt?.receiptNumber}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingReceipt(null)}>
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
