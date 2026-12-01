import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useCustomers } from '../hooks/useCustomers';
import { Customer, CustomerStatus, CreateCustomerInput } from '../types/sales.types';
import { CustomerStatusBadge } from '../components/SalesBadges';
import { CustomerModal } from '../components/CustomerModal';
import { customerStatusList } from '../schemas/sales.schema';
import { formatSalesDate } from '../utils/formatters';

export const CustomersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: customersData,
    isLoading,
    isError,
    error,
    createCustomer,
    isCreating,
    updateCustomer,
    isUpdating,
    deleteCustomer,
    isDeleting,
  } = useCustomers({
    search: search || undefined,
    status: statusFilter || undefined,
    page,
    limit,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);

  const handleSave = async (data: CreateCustomerInput) => {
    if (editingCustomer) {
      await updateCustomer({ id: editingCustomer.id, ...data });
    } else {
      await createCustomer(data);
    }
  };

  const handleDelete = async () => {
    if (!deletingCustomer) return;
    await deleteCustomer(deletingCustomer.id);
    setDeletingCustomer(null);
  };

  const columns: Column<Customer>[] = [
    {
      header: 'Code',
      render: (c) => (
        <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{c.customerCode}</span>
      ),
      width: '120px',
    },
    {
      header: 'Customer',
      render: (c) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.name}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.email}</div>
        </div>
      ),
    },
    {
      header: 'Phone',
      render: (c) => c.phone || '—',
      width: '140px',
    },
    {
      header: 'Location',
      render: (c) => {
        const parts = [c.city, c.state, c.country].filter(Boolean);
        return parts.length > 0 ? parts.join(', ') : '—';
      },
    },
    {
      header: 'Tax #',
      render: (c) => c.taxNumber || '—',
      width: '130px',
    },
    {
      header: 'Status',
      render: (c) => <CustomerStatusBadge status={c.status} />,
      width: '110px',
    },
    {
      header: 'Actions',
      render: (c) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button
            variant="ghost"
            size="sm"
            title="View Customer"
            onClick={() => setViewingCustomer(c)}
          >
            <Eye size={14} />
          </Button>
          <RequirePermission permission="sales.customer.edit">
            <Button
              variant="ghost"
              size="sm"
              title="Edit Customer"
              onClick={() => {
                setEditingCustomer(c);
                setIsModalOpen(true);
              }}
            >
              <Edit2 size={14} />
            </Button>
          </RequirePermission>
          <RequirePermission permission="sales.customer.delete">
            <Button
              variant="ghost"
              size="sm"
              title="Delete Customer"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingCustomer(c)}
            >
              <Trash2 size={14} />
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '140px',
    },
  ];

  const customers = customersData?.items || [];
  const pagination = customersData?.pagination;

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
            Sales Customers
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Manage billing profiles, contact details, and tax identifiers.
          </p>
        </div>

        <RequirePermission permission="sales.customer.create">
          <Button
            onClick={() => {
              setEditingCustomer(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Customer
          </Button>
        </RequirePermission>
      </div>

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
              placeholder="Search by code, name, or email..."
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
              setStatusFilter(e.target.value as CustomerStatus | '');
              setPage(1);
            }}
            style={selectStyle}
          >
            <option value="">All Statuses</option>
            {customerStatusList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load customers: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={customers}
            isLoading={isLoading}
            emptyMessage="No customers found. Create your first sales customer to begin."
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

      {/* Create / Edit Customer Modal */}
      <CustomerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSave}
        customer={editingCustomer}
        isLoading={isCreating || isUpdating}
      />

      {/* View Customer Detail Modal */}
      <Modal
        isOpen={!!viewingCustomer}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer ? `Customer: ${viewingCustomer.name}` : 'Customer Details'}
      >
        {viewingCustomer && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)' }}>Code: <strong>{viewingCustomer.customerCode}</strong></span>
              <CustomerStatusBadge status={viewingCustomer.status} />
            </div>
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Email</div>
                <div>{viewingCustomer.email}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Phone</div>
                <div>{viewingCustomer.phone || '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tax / GST Number</div>
                <div>{viewingCustomer.taxNumber || '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Created</div>
                <div>{formatSalesDate(viewingCustomer.createdAt)}</div>
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Billing Address</div>
              <div>
                {[
                  viewingCustomer.address,
                  viewingCustomer.city,
                  viewingCustomer.state,
                  viewingCustomer.postalCode,
                  viewingCustomer.country,
                ]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setViewingCustomer(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingCustomer}
        onClose={() => setDeletingCustomer(null)}
        title="Confirm Delete Customer"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Are you sure you want to delete customer <strong>{deletingCustomer?.name}</strong> (
          {deletingCustomer?.customerCode})? This action cannot be undone.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setDeletingCustomer(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Delete Customer
          </Button>
        </div>
      </Modal>
    </div>
  );
};
