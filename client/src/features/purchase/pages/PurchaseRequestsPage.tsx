import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2, Send, Check, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { usePurchaseRequests } from '../hooks/usePurchaseRequests';
import { useSuppliers } from '../hooks/useSuppliers';
import { purchaseRequestsApi } from '../api/purchaseRequestsApi';
import {
  PurchaseRequestListItem,
  PurchaseRequestDetail,
  PurchaseRequestStatus,
  CreatePurchaseRequestInput,
} from '../types/purchase.types';
import { PurchaseRequestStatusBadge } from '../components/PurchaseBadges';
import { PurchaseRequestModal } from '../components/PurchaseRequestModal';
import { purchaseRequestStatusList } from '../schemas/purchase.schema';
import { formatPurchaseDate, formatPurchaseCurrency } from '../utils/formatters';

export const PurchaseRequestsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PurchaseRequestStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewSuppliers = hasPermission('purchase.supplier.view');

  const {
    data: requestsData,
    isLoading,
    isError,
    error,
    createPurchaseRequest,
    isCreating,
    updatePurchaseRequest,
    isUpdating,
    updatePurchaseRequestStatus,
    isUpdatingStatus,
    deletePurchaseRequest,
    isDeleting,
  } = usePurchaseRequests({
    search: search || undefined,
    status: statusFilter || undefined,
    page,
    limit,
  });

  const { data: suppliersData } = useSuppliers(
    { page: 1, limit: 100 },
    { enabled: canViewSuppliers }
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<PurchaseRequestDetail | null>(null);
  const [viewingRequest, setViewingRequest] = useState<PurchaseRequestDetail | null>(null);
  const [deletingRequest, setDeletingRequest] = useState<PurchaseRequestListItem | null>(null);

  const handleOpenView = async (id: string) => {
    const detail = await purchaseRequestsApi.getById(id);
    setViewingRequest(detail);
  };

  const handleOpenEdit = async (id: string) => {
    const detail = await purchaseRequestsApi.getById(id);
    setEditingRequest(detail);
    setIsModalOpen(true);
  };

  const handleSave = async (data: CreatePurchaseRequestInput) => {
    if (editingRequest) {
      await updatePurchaseRequest({ id: editingRequest.id, ...data });
    } else {
      await createPurchaseRequest(data);
    }
  };

  const handleStatusChange = async (id: string, status: PurchaseRequestStatus) => {
    await updatePurchaseRequestStatus({ id, status });
  };

  const handleDelete = async () => {
    if (!deletingRequest) return;
    await deletePurchaseRequest(deletingRequest.id);
    setDeletingRequest(null);
  };

  const columns: Column<PurchaseRequestListItem>[] = [
    {
      header: 'Request #',
      render: (r) => (
        <span
          onClick={() => handleOpenView(r.id)}
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
        >
          {r.requestNumber}
        </span>
      ),
      width: '130px',
    },
    {
      header: 'Supplier',
      render: (r) => r.supplierName || 'Any / Unassigned',
    },
    {
      header: 'Request Date',
      render: (r) => formatPurchaseDate(r.requestDate),
      width: '125px',
    },
    {
      header: 'Required By',
      render: (r) => formatPurchaseDate(r.requiredBy),
      width: '125px',
    },
    {
      header: 'Items',
      render: (r) => r.itemCount,
      width: '80px',
    },
    {
      header: 'Total',
      render: (r) => (
        <span style={{ fontWeight: 600 }}>{formatPurchaseCurrency(r.totalAmount, r.currency)}</span>
      ),
      width: '130px',
    },
    {
      header: 'Status',
      render: (r) => <PurchaseRequestStatusBadge status={r.status} />,
      width: '120px',
    },
    {
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Request" onClick={() => handleOpenView(r.id)}>
            <Eye size={14} />
          </Button>
          {r.status === 'DRAFT' && (
            <>
              <RequirePermission permission="purchase.request.approve">
                <Button
                  variant="ghost"
                  size="sm"
                  title="Submit Request"
                  disabled={isUpdatingStatus}
                  onClick={() => handleStatusChange(r.id, 'SUBMITTED')}
                >
                  <Send size={14} />
                </Button>
              </RequirePermission>
              <RequirePermission permission="purchase.request.update">
                <Button
                  variant="ghost"
                  size="sm"
                  title="Edit Request"
                  onClick={() => handleOpenEdit(r.id)}
                >
                  <Edit2 size={14} />
                </Button>
              </RequirePermission>
            </>
          )}
          {r.status === 'SUBMITTED' && (
            <RequirePermission permission="purchase.request.approve">
              <Button
                variant="ghost"
                size="sm"
                title="Approve Request"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--success)' }}
                onClick={() => handleStatusChange(r.id, 'APPROVED')}
              >
                <Check size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                title="Reject Request"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--danger)' }}
                onClick={() => handleStatusChange(r.id, 'REJECTED')}
              >
                <X size={14} />
              </Button>
            </RequirePermission>
          )}
          {(r.status === 'DRAFT' || r.status === 'CANCELLED') && (
            <RequirePermission permission="purchase.request.delete">
              <Button
                variant="ghost"
                size="sm"
                title="Delete Request"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeletingRequest(r)}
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

  const requests = requestsData?.items || [];
  const pagination = requestsData?.pagination;
  const suppliers = suppliersData?.items || [];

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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Purchase Requests</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Create internal purchase requisitions and manage approval workflows.
          </p>
        </div>
        <RequirePermission permission="purchase.request.create">
          <Button
            onClick={() => {
              setEditingRequest(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            New Request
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
              placeholder="Search by request number..."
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
              setStatusFilter(e.target.value as PurchaseRequestStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {purchaseRequestStatusList.map((s) => (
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
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load purchase requests'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={requests}
        isLoading={isLoading}
        emptyMessage="No purchase requests found."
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
            requests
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

      <PurchaseRequestModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRequest(null);
        }}
        onSubmit={handleSave}
        request={editingRequest}
        suppliers={suppliers}
        isLoading={isCreating || isUpdating}
      />

      {/* Detail Modal */}
      <Modal
        isOpen={!!viewingRequest}
        onClose={() => setViewingRequest(null)}
        title={viewingRequest ? `Purchase Request ${viewingRequest.requestNumber}` : 'Request Details'}
        maxWidth="680px"
      >
        {viewingRequest && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Status</div>
                <PurchaseRequestStatusBadge status={viewingRequest.status} />
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Supplier</div>
                <div>{viewingRequest.supplier?.name || 'Any / Unassigned'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Required By</div>
                <div>{formatPurchaseDate(viewingRequest.requiredBy)}</div>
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
                  {viewingRequest.items.map((it) => (
                    <tr key={it.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{it.itemDescription}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>{it.quantity}</td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>
                        {formatPurchaseCurrency(it.unitPrice, viewingRequest.currency)}
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatPurchaseCurrency(it.lineTotal, viewingRequest.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1.5rem' }}>
              <span>Subtotal: {formatPurchaseCurrency(viewingRequest.subtotal, viewingRequest.currency)}</span>
              <span>Tax: {formatPurchaseCurrency(viewingRequest.taxAmount, viewingRequest.currency)}</span>
              <strong>Total: {formatPurchaseCurrency(viewingRequest.totalAmount, viewingRequest.currency)}</strong>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={!!deletingRequest}
        onClose={() => setDeletingRequest(null)}
        title="Delete Purchase Request"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingRequest?.requestNumber}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingRequest(null)}>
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
