import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, CreditCard, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useSupplierBills } from '../hooks/useSupplierBills';
import { useSuppliers } from '../hooks/useSuppliers';
import { usePurchaseOrders } from '../hooks/usePurchaseOrders';
import { supplierBillsApi } from '../api/supplierBillsApi';
import {
  SupplierBillListItem,
  SupplierBillDetail,
  SupplierBillStatus,
  CreateSupplierBillInput,
  RecordBillPaymentInput,
} from '../types/purchase.types';
import { SupplierBillStatusBadge } from '../components/PurchaseBadges';
import { SupplierBillModal } from '../components/SupplierBillModal';
import { BillPaymentModal } from '../components/BillPaymentModal';
import { supplierBillStatusList } from '../schemas/purchase.schema';
import { formatPurchaseDate, formatPurchaseCurrency } from '../utils/formatters';

export const SupplierBillsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SupplierBillStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewSuppliers = hasPermission('purchase.supplier.view');
  const canViewOrders = hasPermission('purchase.order.view');

  const {
    data: billsData,
    isLoading,
    isError,
    error,
    createSupplierBill,
    isCreating,
    updateSupplierBill,
    isUpdating,
    updateSupplierBillStatus,
    isUpdatingStatus,
    recordBillPayment,
    isRecordingPayment,
    deleteSupplierBill,
    isDeleting,
  } = useSupplierBills({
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
  const [editingBill, setEditingBill] = useState<SupplierBillDetail | null>(null);
  const [viewingBill, setViewingBill] = useState<SupplierBillDetail | null>(null);
  const [payingBill, setPayingBill] = useState<SupplierBillListItem | null>(null);
  const [deletingBill, setDeletingBill] = useState<SupplierBillListItem | null>(null);

  const handleOpenView = async (id: string) => {
    const detail = await supplierBillsApi.getById(id);
    setViewingBill(detail);
  };

  const handleOpenEdit = async (id: string) => {
    const detail = await supplierBillsApi.getById(id);
    setEditingBill(detail);
    setIsModalOpen(true);
  };

  const handleSave = async (data: CreateSupplierBillInput) => {
    if (editingBill) {
      const { purchaseOrderId: _po, ...updatePayload } = data;
      await updateSupplierBill({ id: editingBill.id, ...updatePayload });
    } else {
      await createSupplierBill(data);
    }
  };

  const handleStatusChange = async (id: string, status: SupplierBillStatus) => {
    const updated = await updateSupplierBillStatus({ id, status });
    if (viewingBill?.id === id) setViewingBill(updated);
  };

  const handleRecordPayment = async (data: RecordBillPaymentInput) => {
    await recordBillPayment(data);
  };

  const handleDelete = async () => {
    if (!deletingBill) return;
    await deleteSupplierBill(deletingBill.id);
    setDeletingBill(null);
  };

  const columns: Column<SupplierBillListItem>[] = [
    {
      header: 'Bill #',
      render: (b) => (
        <span
          onClick={() => handleOpenView(b.id)}
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
        >
          {b.billNumber}
        </span>
      ),
      width: '130px',
    },
    { header: 'Supplier', render: (b) => b.supplierName || '—' },
    { header: 'PO #', render: (b) => b.purchaseOrderNumber || '—', width: '120px' },
    { header: 'Bill Date', render: (b) => formatPurchaseDate(b.billDate), width: '115px' },
    { header: 'Due Date', render: (b) => formatPurchaseDate(b.dueDate), width: '115px' },
    {
      header: 'Total',
      render: (b) => formatPurchaseCurrency(b.totalAmount, b.currency),
      width: '120px',
    },
    {
      header: 'Due',
      render: (b) => (
        <span style={{ fontWeight: 600, color: b.amountDue > 0 ? 'var(--warning)' : 'var(--success)' }}>
          {formatPurchaseCurrency(b.amountDue, b.currency)}
        </span>
      ),
      width: '120px',
    },
    {
      header: 'Status',
      render: (b) => <SupplierBillStatusBadge status={b.status} />,
      width: '115px',
    },
    {
      header: 'Actions',
      render: (b) => (
        <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Bill" onClick={() => handleOpenView(b.id)}>
            <Eye size={14} />
          </Button>
          {b.status !== 'CANCELLED' && b.amountDue > 0 && (
            <RequirePermission permission="purchase.bill.payment">
              <Button
                variant="ghost"
                size="sm"
                title="Record Payment"
                style={{ color: 'var(--success)' }}
                onClick={() => setPayingBill(b)}
              >
                <CreditCard size={14} />
              </Button>
            </RequirePermission>
          )}
          {b.status === 'DRAFT' && (
            <RequirePermission permission="purchase.bill.update">
              <Button
                variant="ghost"
                size="sm"
                title="Edit Bill"
                onClick={() => handleOpenEdit(b.id)}
              >
                <Edit2 size={14} />
              </Button>
            </RequirePermission>
          )}
          {(b.status === 'DRAFT' || b.status === 'CANCELLED') && (
            <RequirePermission permission="purchase.bill.delete">
              <Button
                variant="ghost"
                size="sm"
                title="Delete Bill"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeletingBill(b)}
              >
                <Trash2 size={14} />
              </Button>
            </RequirePermission>
          )}
        </div>
      ),
      width: '165px',
    },
  ];

  const bills = billsData?.items || [];
  const pagination = billsData?.pagination;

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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Supplier Bills</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Manage vendor invoices, payment statuses, and partial or full settlements.
          </p>
        </div>
        <RequirePermission permission="purchase.bill.create">
          <Button
            onClick={() => {
              setEditingBill(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            New Supplier Bill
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
              placeholder="Search by bill number..."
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
              setStatusFilter(e.target.value as SupplierBillStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {supplierBillStatusList.map((s) => (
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
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load supplier bills'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={bills}
        isLoading={isLoading}
        emptyMessage="No supplier bills found."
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
            bills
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

      <SupplierBillModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingBill(null);
        }}
        onSubmit={handleSave}
        bill={editingBill}
        suppliers={suppliersData?.items || []}
        purchaseOrders={ordersData?.items || []}
        isLoading={isCreating || isUpdating}
      />

      <BillPaymentModal
        isOpen={!!payingBill}
        onClose={() => setPayingBill(null)}
        onSubmit={handleRecordPayment}
        bill={payingBill}
        isLoading={isRecordingPayment}
      />

      {/* Detail Modal */}
      <Modal
        isOpen={!!viewingBill}
        onClose={() => setViewingBill(null)}
        title={viewingBill ? `Supplier Bill ${viewingBill.billNumber}` : 'Bill Details'}
        maxWidth="720px"
      >
        {viewingBill && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <SupplierBillStatusBadge status={viewingBill.status} />
              {viewingBill.status !== 'PAID' && viewingBill.status !== 'CANCELLED' && (
                <RequirePermission permission="purchase.bill.update">
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Status:</span>
                    <select
                      style={selectStyle}
                      value={viewingBill.status}
                      disabled={isUpdatingStatus}
                      onChange={(e) =>
                        handleStatusChange(viewingBill.id, e.target.value as SupplierBillStatus)
                      }
                    >
                      {supplierBillStatusList.map((s) => (
                        <option key={s} value={s}>
                          {s}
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
                <div style={{ fontWeight: 600 }}>{viewingBill.supplier?.name || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Amount Paid</div>
                <div>{formatPurchaseCurrency(viewingBill.amountPaid, viewingBill.currency)}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Amount Due</div>
                <div style={{ fontWeight: 600 }}>
                  {formatPurchaseCurrency(viewingBill.amountDue, viewingBill.currency)}
                </div>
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
                  {viewingBill.items.map((it) => (
                    <tr key={it.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{it.itemDescription}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>{it.quantity}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>
                        {formatPurchaseCurrency(it.unitPrice, viewingBill.currency)}
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatPurchaseCurrency(it.lineTotal, viewingBill.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1.5rem' }}>
              <span>Subtotal: {formatPurchaseCurrency(viewingBill.subtotal, viewingBill.currency)}</span>
              <span>Tax: {formatPurchaseCurrency(viewingBill.taxAmount, viewingBill.currency)}</span>
              <strong>Total: {formatPurchaseCurrency(viewingBill.totalAmount, viewingBill.currency)}</strong>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={!!deletingBill}
        onClose={() => setDeletingBill(null)}
        title="Delete Supplier Bill"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingBill?.billNumber}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingBill(null)}>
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
