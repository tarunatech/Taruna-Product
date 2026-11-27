import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { LineItemsEditor, LineItemDraft } from './LineItemsEditor';
import { CreateQuotationInput, Customer, Quotation } from '../types/sales.types';
import { quotationFormSchema } from '../schemas/sales.schema';

interface QuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateQuotationInput) => Promise<void>;
  quotation?: Quotation | null;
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

export const QuotationModal: React.FC<QuotationModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  quotation,
  customers,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    customerId: '',
    quotationNumber: '',
    issueDate: new Date().toISOString().substring(0, 10),
    validUntil: '',
    currency: 'USD',
    notes: '',
    terms: '',
    items: [emptyItem()],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (quotation) {
      setFormData({
        customerId: quotation.customerId || '',
        quotationNumber: quotation.quotationNumber || '',
        issueDate: quotation.issueDate
          ? new Date(quotation.issueDate).toISOString().substring(0, 10)
          : new Date().toISOString().substring(0, 10),
        validUntil: quotation.validUntil
          ? new Date(quotation.validUntil).toISOString().substring(0, 10)
          : '',
        currency: quotation.currency || 'USD',
        notes: quotation.notes || '',
        terms: quotation.terms || '',
        items:
          quotation.items && quotation.items.length > 0
            ? quotation.items.map((item) => ({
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
        quotationNumber: '',
        issueDate: new Date().toISOString().substring(0, 10),
        validUntil: '',
        currency: 'USD',
        notes: '',
        terms: '',
        items: [emptyItem()],
      });
    }
    setErrors({});
  }, [quotation, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = quotationFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreateQuotationInput = {
      customerId: result.data.customerId,
      quotationNumber: result.data.quotationNumber || undefined,
      issueDate: result.data.issueDate ? new Date(result.data.issueDate).toISOString() : undefined,
      validUntil: result.data.validUntil ? new Date(result.data.validUntil).toISOString() : null,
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
        form: err.response?.data?.message || err.message || 'Failed to save quotation',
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
      title={quotation ? `Edit Quotation (${quotation.quotationNumber})` : 'Create New Quotation'}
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
            maxLength={5}
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })}
            error={errors.currency}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
          {!quotation && (
            <Input
              label="Quotation # (Optional)"
              placeholder="Auto-generated"
              value={formData.quotationNumber}
              onChange={(e) => setFormData({ ...formData, quotationNumber: e.target.value })}
              error={errors.quotationNumber}
            />
          )}
          <Input
            label="Issue Date"
            type="date"
            value={formData.issueDate}
            onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
            error={errors.issueDate}
          />
          <Input
            label="Valid Until"
            type="date"
            value={formData.validUntil}
            onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
            error={errors.validUntil}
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
            placeholder="Customer-facing notes"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            error={errors.notes}
          />
          <Input
            label="Terms & Conditions"
            placeholder="e.g. Valid for 30 days"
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
            {quotation ? 'Save Quotation' : 'Create Quotation'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
