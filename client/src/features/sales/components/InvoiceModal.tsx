import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { LineItemsEditor, LineItemDraft } from './LineItemsEditor';
import { CreateInvoiceInput, Customer, Invoice } from '../types/sales.types';
import { invoiceFormSchema } from '../schemas/sales.schema';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateInvoiceInput) => Promise<void>;
  invoice?: Invoice | null;
  customers: Customer[];
  isLoading?: boolean;
}

const emptyItem = (): LineItemDraft => ({
  itemDescription: '',
  quantity: 1,
  unitPrice: 0,
  taxRate: 0,
  discount: 0,
});

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  invoice,
  customers,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    customerId: '',
    salesOrderId: '',
    issueDate: new Date().toISOString().substring(0, 10),
    dueDate: '',
    currency: 'USD',
    notes: '',
    terms: '',
    items: [emptyItem()],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (invoice) {
      setFormData({
        customerId: invoice.customerId || '',
        salesOrderId: invoice.salesOrderId || '',
        issueDate: invoice.issueDate
          ? new Date(invoice.issueDate).toISOString().substring(0, 10)
          : new Date().toISOString().substring(0, 10),
        dueDate: invoice.dueDate
          ? new Date(invoice.dueDate).toISOString().substring(0, 10)
          : '',
        currency: invoice.currency || 'USD',
        notes: invoice.notes || '',
        terms: invoice.terms || '',
        items:
          invoice.items && invoice.items.length > 0
            ? invoice.items.map((item) => ({
                itemDescription: item.itemDescription,
                quantity: Number(item.quantity),
                unitPrice: Number(item.unitPrice),
                taxRate: Number(item.taxRate || 0),
                discount: Number(item.discount || 0),
              }))
            : [emptyItem()],
      });
    } else {
      setFormData({
        customerId: '',
        salesOrderId: '',
        issueDate: new Date().toISOString().substring(0, 10),
        dueDate: '',
        currency: 'USD',
        notes: '',
        terms: '',
        items: [emptyItem()],
      });
    }
    setErrors({});
  }, [invoice, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = invoiceFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreateInvoiceInput = {
      customerId: result.data.customerId,
      salesOrderId: result.data.salesOrderId || null,
      issueDate: result.data.issueDate ? new Date(result.data.issueDate).toISOString() : undefined,
      dueDate: result.data.dueDate ? new Date(result.data.dueDate).toISOString() : null,
      currency: result.data.currency,
      notes: result.data.notes || null,
      terms: result.data.terms || null,
      items: result.data.items,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save invoice',
      });
    }
  };

  const selectStyle: React.CSSProperties = {
    padding: '0.65rem 0.9rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.95rem',
    outline: 'none',
    width: '100%',
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={invoice ? `Edit Invoice (${invoice.invoiceNumber})` : 'Create New Invoice'}
      maxWidth="780px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {errors.form && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: 'var(--danger-light)',
              color: 'var(--danger)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.85rem',
            }}
          >
            {errors.form}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Customer *
            </label>
            <select
              value={formData.customerId}
              onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
              style={selectStyle}
              required
            >
              <option value="">-- Select customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.customerCode})
                </option>
              ))}
            </select>
            {errors.customerId && (
              <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{errors.customerId}</span>
            )}
          </div>

          <Input
            label="Currency"
            maxLength={3}
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })}
            error={errors.currency}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          {!invoice && (
            <Input
              label="Issue Date"
              type="date"
              value={formData.issueDate}
              onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
              error={errors.issueDate}
            />
          )}
          <Input
            label="Due Date"
            type="date"
            value={formData.dueDate}
            onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
            error={errors.dueDate}
          />
        </div>

        <LineItemsEditor
          items={formData.items}
          onChange={(items) => setFormData({ ...formData, items })}
          currency={formData.currency}
          error={errors.items}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Notes"
            placeholder="Invoice notes"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            error={errors.notes}
          />
          <Input
            label="Terms"
            placeholder="Net 30"
            value={formData.terms}
            onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
            error={errors.terms}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {invoice ? 'Save Invoice' : 'Create Invoice'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
