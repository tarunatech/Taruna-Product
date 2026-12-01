import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  SupplierBillListItem,
  SupplierBillPaymentMethod,
  RecordBillPaymentInput,
} from '../types/purchase.types';
import { recordBillPaymentSchema, billPaymentMethodList } from '../schemas/purchase.schema';
import { formatPurchaseCurrency } from '../utils/formatters';

interface BillPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: RecordBillPaymentInput) => Promise<void>;
  bill: SupplierBillListItem | null;
  isLoading?: boolean;
}

export const BillPaymentModal: React.FC<BillPaymentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  bill,
  isLoading = false,
}) => {
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<SupplierBillPaymentMethod>('BANK_TRANSFER');
  const [paymentReference, setPaymentReference] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (bill) {
      setAmountPaid(String(bill.amountDue ?? 0));
      setPaymentMethod('BANK_TRANSFER');
      setPaymentReference('');
    }
    setErrors({});
  }, [bill, isOpen]);

  if (!bill) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = recordBillPaymentSchema.safeParse({
      amountPaid: Number(amountPaid),
      paymentMethod,
      paymentReference,
    });

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    try {
      await onSubmit({
        id: bill.id,
        amountPaid: result.data.amountPaid,
        paymentMethod: result.data.paymentMethod,
        paymentReference: result.data.paymentReference || undefined,
      });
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Record Payment – ${bill.billNumber}`}
      maxWidth="460px"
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

        <div
          style={{
            padding: '0.75rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            fontSize: '0.88rem',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>Amount Due:</span>
          <strong>{formatPurchaseCurrency(bill.amountDue, bill.currency)}</strong>
        </div>

        <Input
          label="Payment Amount *"
          type="number"
          min="0.01"
          step="0.01"
          value={amountPaid}
          onChange={(e) => setAmountPaid(e.target.value)}
          error={errors.amountPaid}
          required
        />

        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.85rem',
              fontWeight: 500,
              color: 'var(--text-secondary)',
              marginBottom: '0.4rem',
            }}
          >
            Payment Method *
          </label>
          <select
            style={selectStyle}
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as SupplierBillPaymentMethod)}
          >
            {billPaymentMethodList.map((m) => (
              <option key={m} value={m}>
                {m.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        <Input
          label="Payment Reference"
          placeholder="TRX-123456"
          value={paymentReference}
          onChange={(e) => setPaymentReference(e.target.value)}
          error={errors.paymentReference}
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
