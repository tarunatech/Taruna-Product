import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  PurchaseRequestDetail,
  Supplier,
  PurchaseLineItemInput,
  CreatePurchaseRequestInput,
} from '../types/purchase.types';
import { purchaseRequestFormSchema } from '../schemas/purchase.schema';
import { PurchaseLineItemsEditor } from './PurchaseLineItemsEditor';
import { toDateInputValue } from '../utils/formatters';

interface PurchaseRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreatePurchaseRequestInput) => Promise<void>;
  request?: PurchaseRequestDetail | null;
  suppliers?: Supplier[];
  isLoading?: boolean;
}

const emptyLineItem = (): PurchaseLineItemInput => ({
  itemDescription: '',
  quantity: 1,
  unitPrice: 0,
  taxRate: 0,
  discount: 0,
});

export const PurchaseRequestModal: React.FC<PurchaseRequestModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  request,
  suppliers = [],
  isLoading = false,
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [requiredBy, setRequiredBy] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseLineItemInput[]>([emptyLineItem()]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (request) {
      setSupplierId(request.supplierId || '');
      setRequiredBy(toDateInputValue(request.requiredBy));
      setCurrency(request.currency || 'USD');
      setNotes(request.notes || '');
      setItems(
        request.items && request.items.length > 0
          ? request.items.map((it) => ({
              itemDescription: it.itemDescription,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              taxRate: it.taxRate,
              discount: it.discount,
            }))
          : [emptyLineItem()]
      );
    } else {
      setSupplierId('');
      setRequiredBy('');
      setCurrency('USD');
      setNotes('');
      setItems([emptyLineItem()]);
    }
    setErrors({});
  }, [request, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = purchaseRequestFormSchema.safeParse({
      supplierId,
      requiredBy,
      currency: currency.toUpperCase(),
      notes,
      items,
    });

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const key = String(err.path[0] || 'form');
        fieldErrors[key] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreatePurchaseRequestInput = {
      supplierId: result.data.supplierId || null,
      requiredBy: result.data.requiredBy ? new Date(result.data.requiredBy).toISOString() : null,
      currency: result.data.currency,
      notes: result.data.notes || null,
      items: result.data.items,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save purchase request',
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
      title={request ? `Edit Purchase Request (${request.requestNumber})` : 'New Purchase Request'}
      maxWidth="760px"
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

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1rem' }}>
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
              Preferred Supplier
            </label>
            <select
              style={selectStyle}
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            >
              <option value="">Any / Unassigned</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.supplierCode})
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Required By"
            type="date"
            value={requiredBy}
            onChange={(e) => setRequiredBy(e.target.value)}
          />
          <Input
            label="Currency"
            maxLength={3}
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            error={errors.currency}
          />
        </div>

        <PurchaseLineItemsEditor
          items={items}
          onChange={setItems}
          currency={currency}
          error={errors.items}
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
            Notes
          </label>
          <textarea
            rows={2}
            placeholder="Justification or delivery instructions..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{
              ...selectStyle,
              resize: 'vertical',
              fontFamily: 'inherit',
            }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {request ? 'Save Changes' : 'Create Request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
