import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  CreatePaymentInput,
  InvoiceListItem,
  PaymentMethod,
} from '../types/sales.types';
import { paymentFormSchema, paymentMethodList } from '../schemas/sales.schema';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreatePaymentInput) => Promise<void>;
  invoices: InvoiceListItem[];
  defaultInvoiceId?: string;
  isLoading?: boolean;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  invoices,
  defaultInvoiceId = '',
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    invoiceId: '',
    paymentMethod: 'BANK_TRANSFER' as PaymentMethod,
    amount: 0,
    currency: 'USD',
    paymentDate: new Date().toISOString().substring(0, 10),
    reference: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const selectedInv = invoices.find((inv) => inv.id === defaultInvoiceId);
    setFormData({
      invoiceId: defaultInvoiceId || '',
      paymentMethod: 'BANK_TRANSFER',
      amount: selectedInv ? Number(selectedInv.amountDue) : 0,
      currency: selectedInv?.currency || 'USD',
      paymentDate: new Date().toISOString().substring(0, 10),
      reference: '',
      notes: '',
    });
    setErrors({});
  }, [defaultInvoiceId, invoices, isOpen]);

  const handleInvoiceChange = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    setFormData((prev) => ({
      ...prev,
      invoiceId,
      amount: inv ? Number(inv.amountDue) : prev.amount,
      currency: inv?.currency || prev.currency,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = paymentFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreatePaymentInput = {
      invoiceId: result.data.invoiceId,
      paymentMethod: result.data.paymentMethod,
      amount: result.data.amount,
      currency: result.data.currency,
      paymentDate: result.data.paymentDate
        ? new Date(result.data.paymentDate).toISOString()
        : undefined,
      reference: result.data.reference || undefined,
      notes: result.data.notes || undefined,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to record payment',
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

  const payableInvoices = invoices.filter(
    (inv) => inv.status !== 'CANCELLED' && inv.status !== 'PAID'
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Payment">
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Invoice *
          </label>
          <select
            value={formData.invoiceId}
            onChange={(e) => handleInvoiceChange(e.target.value)}
            style={selectStyle}
            required
          >
            <option value="">-- Select an invoice --</option>
            {payableInvoices.map((inv) => (
              <option key={inv.id} value={inv.id}>
                {inv.invoiceNumber} — {inv.customerName || inv.customerId} (Due: {inv.currency}{' '}
                {Number(inv.amountDue).toFixed(2)})
              </option>
            ))}
          </select>
          {errors.invoiceId && (
            <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{errors.invoiceId}</span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Payment Method *
            </label>
            <select
              value={formData.paymentMethod}
              onChange={(e) =>
                setFormData({ ...formData, paymentMethod: e.target.value as PaymentMethod })
              }
              style={selectStyle}
            >
              {paymentMethodList.map((m) => (
                <option key={m} value={m}>
                  {m.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Payment Date"
            type="date"
            value={formData.paymentDate}
            onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
            error={errors.paymentDate}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
          <Input
            label="Amount *"
            type="number"
            min="0.01"
            step="any"
            value={formData.amount}
            onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
            error={errors.amount}
            required
          />
          <Input
            label="Currency"
            maxLength={3}
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })}
            error={errors.currency}
          />
        </div>

        <Input
          label="Reference / Transaction ID"
          placeholder="e.g. TXN-994021 / Cheque #412"
          value={formData.reference}
          onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
          error={errors.reference}
        />

        <Input
          label="Notes"
          placeholder="Optional payment notes"
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          error={errors.notes}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            Record Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
};
