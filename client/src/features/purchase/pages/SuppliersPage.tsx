import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useSuppliers } from '../hooks/useSuppliers';
import { Supplier, SupplierStatus, CreateSupplierInput } from '../types/purchase.types';
import { SupplierStatusBadge } from '../components/PurchaseBadges';
import { SupplierModal } from '../components/SupplierModal';
import { supplierStatusList } from '../schemas/purchase.schema';
import { formatPurchaseDate } from '../utils/formatters';

export const SuppliersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SupplierStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: suppliersData,
    isLoading,
    isError,
    error,
    createSupplier,
    isCreating,
    updateSupplier,
    isUpdating,
    deleteSupplier,
    isDeleting,
  } = useSuppliers({
    search: search || undefined,
    status: statusFilter || undefined,
    page,
    limit,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null);
  const [deletingSupplier, setDeletingSupplier] = useState<Supplier | null>(null);

  const handleSave = async (data: CreateSupplierInput) => {
    if (editingSupplier) {
      await updateSupplier({ id: editingSupplier.id, ...data });
    } else {
      await createSupplier(data);
    }
  };

  const handleDelete = async () => {
    if (!deletingSupplier) return;
    await deleteSupplier(deletingSupplier.id);
    setDeletingSupplier(null);
  };

  const columns: Column<Supplier>[] = [
    {
      header: 'Code',
      render: (s) => (
        <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{s.supplierCode}</span>
      ),
      width: '120px',
    },
    {
      header: 'Supplier',
      render: (s) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.name}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{s.email}</div>
        </div>
      ),
    },
    {
      header: 'Phone',
      render: (s) => s.phone || '—',
      width: '140px',
    },
    {
      header: 'Location',
      render: (s) => {
        const parts = [s.city, s.state, s.country].filter(Boolean);
        return parts.length > 0 ? parts.join(', ') : '—';
      },
    },
    {
      header: 'Tax #',
      render: (s) => s.taxNumber || '—',
      width: '130px',
    },
    {
      header: 'Status',
      render: (s) => <SupplierStatusBadge status={s.status} />,
      width: '110px',
    },
    {
      header: 'Actions',
      render: (s) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button
            variant="ghost"
            size="sm"
            title="View Supplier"
            onClick={() => setViewingSupplier(s)}
          >
            <Eye size={14} />
          </Button>
          <RequirePermission permission="purchase.supplier.edit">
            <Button
              variant="ghost"
              size="sm"
              title="Edit Supplier"
              onClick={() => {
                setEditingSupplier(s);
                setIsModalOpen(true);
              }}
            >
              <Edit2 size={14} />
            </Button>
          </RequirePermission>
          <RequirePermission permission="purchase.supplier.delete">
            <Button
              variant="ghost"
              size="sm"
              title="Delete Supplier"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingSupplier(s)}
            >
              <Trash2 size={14} />
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '140px',
    },
  ];

  const suppliers = suppliersData?.items || [];
  const pagination = suppliersData?.pagination;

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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Suppliers</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Manage vendor directory, tax details, and banking information.
          </p>
        </div>
        <RequirePermission permission="purchase.supplier.create">
          <Button
            onClick={() => {
              setEditingSupplier(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add Supplier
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
              placeholder="Search suppliers by name, code, or email..."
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
              setStatusFilter(e.target.value as SupplierStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {supplierStatusList.map((s) => (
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
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load suppliers'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={suppliers}
        isLoading={isLoading}
        emptyMessage="No suppliers found."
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
            suppliers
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

      <SupplierModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingSupplier(null);
        }}
        onSubmit={handleSave}
        supplier={editingSupplier}
        isLoading={isCreating || isUpdating}
      />

      {/* View Detail Modal */}
      <Modal
        isOpen={!!viewingSupplier}
        onClose={() => setViewingSupplier(null)}
        title={viewingSupplier ? viewingSupplier.name : 'Supplier Details'}
        maxWidth="540px"
      >
        {viewingSupplier && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Supplier Code</div>
                <div style={{ fontWeight: 600 }}>{viewingSupplier.supplierCode}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Status</div>
                <SupplierStatusBadge status={viewingSupplier.status} />
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Email</div>
                <div>{viewingSupplier.email}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Phone</div>
                <div>{viewingSupplier.phone || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Tax Number</div>
                <div>{viewingSupplier.taxNumber || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Created</div>
                <div>{formatPurchaseDate(viewingSupplier.createdAt)}</div>
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Address</div>
              <div>
                {[
                  viewingSupplier.address,
                  viewingSupplier.city,
                  viewingSupplier.state,
                  viewingSupplier.country,
                  viewingSupplier.postalCode,
                ]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </div>
            </div>
            {viewingSupplier.bankDetails && (
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Bank Details</div>
                <div>{viewingSupplier.bankDetails}</div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingSupplier}
        onClose={() => setDeletingSupplier(null)}
        title="Delete Supplier"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete supplier{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingSupplier?.name}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingSupplier(null)}>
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
