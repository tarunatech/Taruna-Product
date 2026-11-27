import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2, CreditCard } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useInvoices, useInvoiceDetail } from '../hooks/useInvoices';
import { useCustomers } from '../hooks/useCustomers';
import { usePayments } from '../hooks/usePayments';
import {
  CreateInvoiceInput,
  CreatePaymentInput,
  InvoiceListItem,
  InvoiceStatus,
} from '../types/sales.types';
import { InvoiceStatusBadge } from '../components/SalesBadges';
import { InvoiceModal } from '../components/InvoiceModal';
import { PaymentModal } from '../components/PaymentModal';
import { invoiceStatusList } from '../schemas/sales.schema';
import { formatSalesCurrency, formatSalesDate } from '../utils/formatters';

const VALID_INVOICE_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  DRAFT: ['SENT', 'CANCELLED'],
  SENT: ['PAID', 'OVERDUE', 'CANCELLED'],
  OVERDUE: ['PAID', 'CANCELLED'],
  PAID: [],
  CANCELLED: [],
};

export const InvoicesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: invoicesData,
    isLoading,
    isError,
    error,
    createInvoice,
    isCreating,
    updateInvoice,
    isUpdating,
    updateInvoiceStatus,
    isUpdatingStatus,
    deleteInvoice,
    isDeleting,
  } = useInvoices({
    search: search || undefined,
    status: statusFilter || undefined,
    overdue: overdueOnly || undefined,
    page,
    limit,
  });

  const { data: customersData } = useCustomers({ limit: 100 });
  const { createPayment, isCreating: isCreatingPayment } = usePayments({ limit: 1 });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [viewingId, setViewingId] = useState<string>('');
  const [payingInvoiceId, setPayingInvoiceId] = useState<string>('');
  const [deletingInvoice, setDeletingInvoice] = useState<InvoiceListItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: editingInvoice } = useInvoiceDetail(editingId);
  const { data: viewingInvoice, isLoading: isLoadingDetail } = useInvoiceDetail(viewingId);

  const handleSave = async (data: CreateInvoiceInput) => {
    if (editingId) {
      await updateInvoice({ id: editingId, ...data });
    } else {
      await createInvoice(data);
    }
  };

  const handleStatusChange = async (id: string, status: InvoiceStatus) => {
    setActionError(null);
    try {
      await updateInvoiceStatus({ id, status });
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to update invoice status');
    }
  };

  const handleRecordPayment = async (payload: CreatePaymentInput) => {
    await createPayment(payload);
    setPayingInvoiceId('');
  };

  const handleDelete = async () => {
    if (!deletingInvoice) return;
    setActionError(null);
    try {
      await deleteInvoice(deletingInvoice.id);
      setDeletingInvoice(null);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to delete invoice');
      setDeletingInvoice(null);
    }
  };

  const columns: Column<InvoiceListItem>[] = [
    {
      header: 'Invoice #',
      render: (inv) => (
        <span
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
          onClick={() => setViewingId(inv.id)}
        >
          {inv.invoiceNumber}
        </span>
      ),
      width: '135px',
    },
    {
      header: 'Customer',
      render: (inv) => (
        <div>
          <div style={{ fontWeight: 500 }}>{inv.customerName || '—'}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {inv.salesOrderNumber ? `Order ${inv.salesOrderNumber}` : inv.customerCode || ''}
          </div>
        </div>
      ),
    },
    {
      header: 'Due Date',
      render: (inv) => formatSalesDate(inv.dueDate),
      width: '115px',
    },
    {
      header: 'Total',
      render: (inv) => formatSalesCurrency(inv.totalAmount, inv.currency),
      width: '115px',
    },
    {
      header: 'Paid / Due',
      render: (inv) => (
        <div style={{ fontSize: '0.82rem' }}>
          <div style={{ color: 'var(--success)', fontWeight: 500 }}>
            Paid: {formatSalesCurrency(inv.amountPaid, inv.currency)}
          </div>
          <div style={{ color: inv.amountDue > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
            Due: {formatSalesCurrency(inv.amountDue, inv.currency)}
          </div>
        </div>
      ),
      width: '140px',
    },
    {
      header: 'Status',
      render: (inv) => <InvoiceStatusBadge status={inv.status} />,
      width: '110px',
    },
    {
      header: 'Actions',
      render: (inv) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Details" onClick={() => setViewingId(inv.id)}>
            <Eye size={14} />
          </Button>

          {inv.status !== 'PAID' && inv.status !== 'CANCELLED' && (
            <RequirePermission permission="sales.payment.create">
              <Button
                variant="outline"
                size="sm"
                title="Record Payment"
                onClick={() => setPayingInvoiceId(inv.id)}
              >
                <CreditCard size={13} /> Pay
              </Button>
            </RequirePermission>
          )}

          {inv.status === 'DRAFT' && (
            <RequirePermission permission="sales.invoice.update">
              <Button
                variant="ghost"
                size="sm"
                title="Edit Invoice"
                onClick={() => {
                  setEditingId(inv.id);
                  setIsModalOpen(true);
                }}
              >
                <Edit2 size={14} />
              </Button>
            </RequirePermission>
          )}

          {(inv.status === 'DRAFT' || inv.status === 'CANCELLED') && (
            <RequirePermission permission="sales.invoice.delete">
              <Button
                variant="ghost"
                size="sm"
                title="Delete Invoice"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeletingInvoice(inv)}
              >
                <Trash2 size={14} />
              </Button>
            </RequirePermission>
          )}
        </div>
      ),
      width: '220px',
    },
  ];

  const invoices = invoicesData?.items || [];
  const pagination = invoicesData?.pagination;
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
            Invoices
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Issue customer invoices, monitor due dates, and collect payments.
          </p>
        </div>

        <RequirePermission permission="sales.invoice.create">
          <Button
            onClick={() => {
              setEditingId('');
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> New Invoice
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
              placeholder="Search by invoice # or customer..."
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
              setStatusFilter(e.target.value as InvoiceStatus | '');
              setPage(1);
            }}
            style={selectStyle}
          >
            <option value="">All Statuses</option>
            {invoiceStatusList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.86rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
            />
            <span>Overdue only</span>
          </label>
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load invoices: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={invoices}
            isLoading={isLoading}
            emptyMessage="No invoices found."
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
      <InvoiceModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingId('');
        }}
        onSubmit={handleSave}
        invoice={editingId ? editingInvoice || null : null}
        customers={customers}
        isLoading={isCreating || isUpdating}
      />

      {/* Record Payment Modal */}
      <PaymentModal
        isOpen={!!payingInvoiceId}
        onClose={() => setPayingInvoiceId('')}
        onSubmit={handleRecordPayment}
        invoices={invoices}
        defaultInvoiceId={payingInvoiceId}
        isLoading={isCreatingPayment}
      />

      {/* View Detail Modal */}
      <Modal
        isOpen={!!viewingId}
        onClose={() => setViewingId('')}
        title={viewingInvoice ? `Invoice ${viewingInvoice.invoiceNumber}` : 'Invoice Details'}
        maxWidth="740px"
      >
        {isLoadingDetail || !viewingInvoice ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading invoice details...
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <InvoiceStatusBadge status={viewingInvoice.status} />

              {VALID_INVOICE_TRANSITIONS[viewingInvoice.status]?.length > 0 && (
                <RequirePermission permission="sales.invoice.update">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Transition to:</span>
                    {VALID_INVOICE_TRANSITIONS[viewingInvoice.status].map((nextStatus) => (
                      <Button
                        key={nextStatus}
                        variant="outline"
                        size="sm"
                        disabled={isUpdatingStatus}
                        onClick={() => handleStatusChange(viewingInvoice.id, nextStatus)}
                      >
                        {nextStatus}
                      </Button>
                    ))}
                  </div>
                </RequirePermission>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Customer</div>
                <div style={{ fontWeight: 600 }}>
                  {viewingInvoice.customer?.name || viewingInvoice.customerName || '—'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Issue Date</div>
                <div>{formatSalesDate(viewingInvoice.issueDate)}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Due Date</div>
                <div>{formatSalesDate(viewingInvoice.dueDate)}</div>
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
                    <th style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewingInvoice.items || []).map((item) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.55rem 0.75rem' }}>{item.itemDescription}</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>{item.quantity}</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>
                        {formatSalesCurrency(item.unitPrice, viewingInvoice.currency)}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>{item.taxRate}%</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatSalesCurrency(item.lineTotal, viewingInvoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', fontSize: '0.88rem', paddingTop: '0.25rem' }}>
              <div>
                <span>Paid: <strong style={{ color: 'var(--success)' }}>{formatSalesCurrency(viewingInvoice.amountPaid, viewingInvoice.currency)}</strong></span>
                <span style={{ marginLeft: '1rem' }}>
                  Due: <strong style={{ color: viewingInvoice.amountDue > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
                    {formatSalesCurrency(viewingInvoice.amountDue, viewingInvoice.currency)}
                  </strong>
                </span>
              </div>
              <div style={{ display: 'flex', gap: '1.25rem' }}>
                <span>Subtotal: <strong>{formatSalesCurrency(viewingInvoice.subtotal, viewingInvoice.currency)}</strong></span>
                <span>Tax: <strong>{formatSalesCurrency(viewingInvoice.taxAmount, viewingInvoice.currency)}</strong></span>
                <span>Total: <strong>{formatSalesCurrency(viewingInvoice.totalAmount, viewingInvoice.currency)}</strong></span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setViewingId('')}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingInvoice}
        onClose={() => setDeletingInvoice(null)}
        title="Delete Invoice"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Are you sure you want to delete invoice <strong>{deletingInvoice?.invoiceNumber}</strong>?
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setDeletingInvoice(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Delete Invoice
          </Button>
        </div>
      </Modal>
    </div>
  );
};
