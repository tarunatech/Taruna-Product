import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2, ArrowRightCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useQuotations, useQuotationDetail } from '../hooks/useQuotations';
import { useCustomers } from '../hooks/useCustomers';
import {
  CreateQuotationInput,
  QuotationListItem,
  QuotationStatus,
} from '../types/sales.types';
import { QuotationStatusBadge } from '../components/SalesBadges';
import { QuotationModal } from '../components/QuotationModal';
import { quotationStatusList } from '../schemas/sales.schema';
import { formatSalesCurrency, formatSalesDate } from '../utils/formatters';

export const QuotationsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: quotationsData,
    isLoading,
    isError,
    error,
    createQuotation,
    isCreating,
    updateQuotation,
    isUpdating,
    updateQuotationStatus,
    isUpdatingStatus,
    convertToOrder,
    isConverting,
    deleteQuotation,
    isDeleting,
  } = useQuotations({
    search: search || undefined,
    status: statusFilter || undefined,
    page,
    limit,
  });

  const { data: customersData } = useCustomers({ limit: 100 });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [viewingId, setViewingId] = useState<string>('');
  const [deletingQuotation, setDeletingQuotation] = useState<QuotationListItem | null>(null);
  const [convertingQuotation, setConvertingQuotation] = useState<QuotationListItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: editingQuotation } = useQuotationDetail(editingId);
  const { data: viewingQuotation, isLoading: isLoadingDetail } = useQuotationDetail(viewingId);

  const handleSave = async (data: CreateQuotationInput) => {
    if (editingId) {
      await updateQuotation({ id: editingId, ...data });
    } else {
      await createQuotation(data);
    }
  };

  const handleStatusChange = async (id: string, status: QuotationStatus) => {
    setActionError(null);
    try {
      await updateQuotationStatus({ id, status });
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to update quotation status');
    }
  };

  const handleConvert = async () => {
    if (!convertingQuotation) return;
    setActionError(null);
    try {
      await convertToOrder({ quotationId: convertingQuotation.id });
      setConvertingQuotation(null);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to convert quotation to order');
      setConvertingQuotation(null);
    }
  };

  const handleDelete = async () => {
    if (!deletingQuotation) return;
    setActionError(null);
    try {
      await deleteQuotation(deletingQuotation.id);
      setDeletingQuotation(null);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to delete quotation');
      setDeletingQuotation(null);
    }
  };

  const columns: Column<QuotationListItem>[] = [
    {
      header: 'Quotation #',
      render: (q) => (
        <span
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
          onClick={() => setViewingId(q.id)}
        >
          {q.quotationNumber}
        </span>
      ),
      width: '135px',
    },
    {
      header: 'Customer',
      render: (q) => (
        <div>
          <div style={{ fontWeight: 500 }}>{q.customerName || '—'}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {q.customerCode || ''}
          </div>
        </div>
      ),
    },
    {
      header: 'Issue Date',
      render: (q) => formatSalesDate(q.issueDate),
      width: '120px',
    },
    {
      header: 'Valid Until',
      render: (q) => formatSalesDate(q.validUntil),
      width: '120px',
    },
    {
      header: 'Total',
      render: (q) => (
        <span style={{ fontWeight: 600 }}>{formatSalesCurrency(q.totalAmount, q.currency)}</span>
      ),
      width: '125px',
    },
    {
      header: 'Status',
      render: (q) => <QuotationStatusBadge status={q.status} />,
      width: '115px',
    },
    {
      header: 'Actions',
      render: (q) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" title="View Details" onClick={() => setViewingId(q.id)}>
            <Eye size={14} />
          </Button>

          {q.status === 'ACCEPTED' && (
            <RequirePermission permission="sales.order.create">
              <Button
                variant="outline"
                size="sm"
                title="Convert to Sales Order"
                onClick={() => setConvertingQuotation(q)}
              >
                <ArrowRightCircle size={13} /> To Order
              </Button>
            </RequirePermission>
          )}

          {q.status !== 'ACCEPTED' && q.status !== 'REJECTED' && (
            <RequirePermission permission="sales.order.create">
              <Button
                variant="ghost"
                size="sm"
                title="Edit Quotation"
                onClick={() => {
                  setEditingId(q.id);
                  setIsModalOpen(true);
                }}
              >
                <Edit2 size={14} />
              </Button>
            </RequirePermission>
          )}

          {q.status !== 'ACCEPTED' && (
            <RequirePermission permission="sales.order.delete">
              <Button
                variant="ghost"
                size="sm"
                title="Delete Quotation"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeletingQuotation(q)}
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

  const quotations = quotationsData?.items || [];
  const pagination = quotationsData?.pagination;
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
            Quotations
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Draft proposals, manage approval statuses, and convert accepted quotes into sales orders.
          </p>
        </div>

        <RequirePermission permission="sales.order.create">
          <Button
            onClick={() => {
              setEditingId('');
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> New Quotation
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
              placeholder="Search by quotation # or customer..."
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
              setStatusFilter(e.target.value as QuotationStatus | '');
              setPage(1);
            }}
            style={selectStyle}
          >
            <option value="">All Statuses</option>
            {quotationStatusList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load quotations: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={quotations}
            isLoading={isLoading}
            emptyMessage="No quotations found. Create your first quotation."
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
      <QuotationModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingId('');
        }}
        onSubmit={handleSave}
        quotation={editingId ? editingQuotation || null : null}
        customers={customers}
        isLoading={isCreating || isUpdating}
      />

      {/* View Detail Modal */}
      <Modal
        isOpen={!!viewingId}
        onClose={() => setViewingId('')}
        title={viewingQuotation ? `Quotation ${viewingQuotation.quotationNumber}` : 'Quotation Details'}
        maxWidth="720px"
      >
        {isLoadingDetail || !viewingQuotation ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading quotation details...
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <QuotationStatusBadge status={viewingQuotation.status} />

              {viewingQuotation.status !== 'ACCEPTED' && (
                <RequirePermission permission="sales.order.create">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Change status:</span>
                    <select
                      value={viewingQuotation.status}
                      disabled={isUpdatingStatus}
                      onChange={(e) =>
                        handleStatusChange(viewingQuotation.id, e.target.value as QuotationStatus)
                      }
                      style={{ ...selectStyle, padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
                    >
                      {quotationStatusList.map((s) => (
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
                  {viewingQuotation.customer?.name || viewingQuotation.customerName || '—'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Issue Date</div>
                <div>{formatSalesDate(viewingQuotation.issueDate)}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Valid Until</div>
                <div>{formatSalesDate(viewingQuotation.validUntil)}</div>
              </div>
            </div>

            {/* Line items */}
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
                  {(viewingQuotation.items || []).map((item) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.55rem 0.75rem' }}>{item.itemDescription}</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>{item.quantity}</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>
                        {formatSalesCurrency(item.unitPrice, viewingQuotation.currency)}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>{item.taxRate}%</td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right' }}>
                        {formatSalesCurrency(item.discount, viewingQuotation.currency)}
                      </td>
                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatSalesCurrency(item.lineTotal, viewingQuotation.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1.5rem', fontSize: '0.88rem' }}>
              <span>Subtotal: <strong>{formatSalesCurrency(viewingQuotation.subtotal, viewingQuotation.currency)}</strong></span>
              <span>Discount: <strong>-{formatSalesCurrency(viewingQuotation.discountAmount, viewingQuotation.currency)}</strong></span>
              <span>Tax: <strong>{formatSalesCurrency(viewingQuotation.taxAmount, viewingQuotation.currency)}</strong></span>
              <span style={{ fontSize: '1rem' }}>
                Total: <strong>{formatSalesCurrency(viewingQuotation.totalAmount, viewingQuotation.currency)}</strong>
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setViewingId('')}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Convert to Order Confirmation Modal */}
      <Modal
        isOpen={!!convertingQuotation}
        onClose={() => setConvertingQuotation(null)}
        title="Convert Quotation to Sales Order"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Convert accepted quotation <strong>{convertingQuotation?.quotationNumber}</strong> into a new Sales Order?
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setConvertingQuotation(null)}>
            Cancel
          </Button>
          <Button isLoading={isConverting} onClick={handleConvert}>
            Convert to Sales Order
          </Button>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingQuotation}
        onClose={() => setDeletingQuotation(null)}
        title="Delete Quotation"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Are you sure you want to delete quotation <strong>{deletingQuotation?.quotationNumber}</strong>?
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setDeletingQuotation(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Delete Quotation
          </Button>
        </div>
      </Modal>
    </div>
  );
};
