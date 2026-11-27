import React, { useState } from 'react';
import { Plus, Search, Eye, RotateCcw, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePayments, usePaymentDetail } from '../hooks/usePayments';
import { useInvoices } from '../hooks/useInvoices';
import {
  CreatePaymentInput,
  PaymentListItem,
  PaymentMethod,
  PaymentStatus,
} from '../types/sales.types';
import { PaymentMethodBadge, PaymentStatusBadge } from '../components/SalesBadges';
import { PaymentModal } from '../components/PaymentModal';
import { paymentMethodList, paymentStatusList } from '../schemas/sales.schema';
import { formatSalesCurrency, formatSalesDate } from '../utils/formatters';

export const PaymentsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | ''>('');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: paymentsData,
    isLoading,
    isError,
    error,
    createPayment,
    isCreating,
    voidOrRefundPayment,
    isUpdatingStatus,
    deletePayment,
    isDeleting,
  } = usePayments({
    search: search || undefined,
    status: statusFilter || undefined,
    paymentMethod: methodFilter || undefined,
    page,
    limit,
  });

  const { data: invoicesData } = useInvoices({ limit: 100 });

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [viewingId, setViewingId] = useState<string>('');
  const [refundTarget, setRefundTarget] = useState<PaymentListItem | null>(null);
  const [refundStatus, setRefundStatus] = useState<'REFUNDED' | 'VOIDED'>('VOIDED');
  const [refundNotes, setRefundNotes] = useState('');
  const [deletingPayment, setDeletingPayment] = useState<PaymentListItem | null>(null);

  const { data: viewingPayment, isLoading: isLoadingDetail } = usePaymentDetail(viewingId);

  const handleCreate = async (payload: CreatePaymentInput) => {
    await createPayment(payload);
  };

  const handleRefundOrVoid = async () => {
    if (!refundTarget) return;
    await voidOrRefundPayment({
      id: refundTarget.id,
      input: { status: refundStatus, notes: refundNotes || undefined },
    });
    setRefundTarget(null);
    setRefundNotes('');
  };

  const handleDelete = async () => {
    if (!deletingPayment) return;
    await deletePayment(deletingPayment.id);
    setDeletingPayment(null);
  };

  const columns: Column<PaymentListItem>[] = [
    {
      header: 'Payment #',
      render: (p) => (
        <span
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
          onClick={() => setViewingId(p.id)}
        >
          {p.paymentNumber}
        </span>
      ),
      width: '130px',
    },
    {
      header: 'Customer',
      render: (p) => (
        <div>
          <div style={{ fontWeight: 500 }}>{p.customerName || '—'}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {p.customerCode || ''}
          </div>
        </div>
      ),
    },
    {
      header: 'Invoice #',
      render: (p) => p.invoiceNumber || '—',
      width: '130px',
    },
    {
      header: 'Method',
      render: (p) => <PaymentMethodBadge method={p.paymentMethod} />,
      width: '130px',
    },
    {
      header: 'Date',
      render: (p) => formatSalesDate(p.paymentDate),
      width: '120px',
    },
    {
      header: 'Amount',
      render: (p) => (
        <span style={{ fontWeight: 600 }}>{formatSalesCurrency(p.amount, p.currency)}</span>
      ),
      width: '125px',
    },
    {
      header: 'Status',
      render: (p) => <PaymentStatusBadge status={p.status} />,
      width: '115px',
    },
    {
      header: 'Actions',
      render: (p) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Details" onClick={() => setViewingId(p.id)}>
            <Eye size={14} />
          </Button>
          {p.status === 'COMPLETED' && (
            <RequirePermission permission="sales.payment.refund">
              <Button
                variant="outline"
                size="sm"
                title="Void or Refund Payment"
                onClick={() => {
                  setRefundTarget(p);
                  setRefundStatus('VOIDED');
                  setRefundNotes('');
                }}
              >
                <RotateCcw size={13} /> Void/Refund
              </Button>
            </RequirePermission>
          )}
          {(p.status === 'FAILED' || p.status === 'VOIDED') && (
            <RequirePermission permission="sales.payment.delete">
              <Button
                variant="ghost"
                size="sm"
                title="Delete Payment"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeletingPayment(p)}
              >
                <Trash2 size={14} />
              </Button>
            </RequirePermission>
          )}
        </div>
      ),
      width: '210px',
    },
  ];

  const payments = paymentsData?.items || [];
  const pagination = paymentsData?.pagination;
  const invoices = invoicesData?.items || [];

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
            Payments
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Track customer payments, transaction references, refunds, and invoice settlements.
          </p>
        </div>

        <RequirePermission permission="sales.payment.create">
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus size={16} /> Record Payment
          </Button>
        </RequirePermission>
      </div>

      {/* Filters */}
      <Card style={{ padding: '0.9rem 1.1rem' }}>
        <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search
              size={15}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search by payment #, reference, or customer..."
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
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value as PaymentMethod | '');
              setPage(1);
            }}
            style={selectStyle}
          >
            <option value="">All Methods</option>
            {paymentMethodList.map((m) => (
              <option key={m} value={m}>
                {m.replace('_', ' ')}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as PaymentStatus | '');
              setPage(1);
            }}
            style={selectStyle}
          >
            <option value="">All Statuses</option>
            {paymentStatusList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load payments: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={payments}
            isLoading={isLoading}
            emptyMessage="No payments recorded yet."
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

      {/* Record Payment Modal */}
      <PaymentModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreate}
        invoices={invoices}
        isLoading={isCreating}
      />

      {/* View Payment Detail Modal */}
      <Modal
        isOpen={!!viewingId}
        onClose={() => setViewingId('')}
        title={viewingPayment ? `Payment ${viewingPayment.paymentNumber}` : 'Payment Details'}
      >
        {isLoadingDetail || !viewingPayment ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading payment details...
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <PaymentMethodBadge method={viewingPayment.paymentMethod} />
              <PaymentStatusBadge status={viewingPayment.status} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Amount</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                  {formatSalesCurrency(viewingPayment.amount, viewingPayment.currency)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Payment Date</div>
                <div>{formatSalesDate(viewingPayment.paymentDate)}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Customer</div>
                <div>{viewingPayment.customer?.name || viewingPayment.customerName || '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Invoice</div>
                <div>{viewingPayment.invoice?.invoiceNumber || viewingPayment.invoiceNumber || '—'}</div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Reference</div>
              <div>{viewingPayment.reference || '—'}</div>
            </div>

            {viewingPayment.notes && (
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Notes</div>
                <div>{viewingPayment.notes}</div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setViewingId('')}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Void / Refund Modal */}
      <Modal
        isOpen={!!refundTarget}
        onClose={() => setRefundTarget(null)}
        title={`Void / Refund Payment (${refundTarget?.paymentNumber || ''})`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Reversing this payment will automatically update the associated invoice&apos;s paid and due balances.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Action
            </label>
            <select
              value={refundStatus}
              onChange={(e) => setRefundStatus(e.target.value as 'REFUNDED' | 'VOIDED')}
              style={selectStyle}
            >
              <option value="VOIDED">Void Payment</option>
              <option value="REFUNDED">Refund Payment</option>
            </select>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Reason / Notes
            </label>
            <input
              type="text"
              placeholder="Optional reason for void/refund"
              value={refundNotes}
              onChange={(e) => setRefundNotes(e.target.value)}
              style={{
                padding: '0.6rem 0.85rem',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-secondary)',
              }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={isUpdatingStatus} onClick={handleRefundOrVoid}>
              Confirm {refundStatus === 'VOIDED' ? 'Void' : 'Refund'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingPayment}
        onClose={() => setDeletingPayment(null)}
        title="Delete Payment Record"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Delete payment <strong>{deletingPayment?.paymentNumber}</strong>? Only failed or voided records can be deleted.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setDeletingPayment(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
};
