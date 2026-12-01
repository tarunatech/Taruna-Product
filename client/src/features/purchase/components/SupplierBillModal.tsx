import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  SupplierBillDetail,
  Supplier,
  PurchaseOrderListItem,
  PurchaseLineItemInput,
  CreateSupplierBillInput,
} from '../types/purchase.types';
import { supplierBillFormSchema } from '../schemas/purchase.schema';
import { purchaseOrdersApi } from '../api/purchaseOrdersApi';
import { PurchaseLineItemsEditor } from './PurchaseLineItemsEditor';
import { toDateInputValue } from '../utils/formatters';

interface SupplierBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateSupplierBillInput) => Promise<void>;
  bill?: SupplierBillDetail | null;
  suppliers?: Supplier[];
  purchaseOrders?: PurchaseOrderListItem[];
  isLoading?: boolean;
}

const emptyLineItem = (): PurchaseLineItemInput => ({
  itemDescription: '',
  quantity: 1,
  unitPrice: 0,
  taxRate: 0,
  discount: 0,
});

export const SupplierBillModal: React.FC<SupplierBillModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  bill,
  suppliers = [],
  purchaseOrders = [],
  isLoading = false,
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseLineItemInput[]>([emptyLineItem()]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (bill) {
      setSupplierId(bill.supplierId || '');
      setPurchaseOrderId(bill.purchaseOrderId || '');
      setDueDate(toDateInputValue(bill.dueDate));
      setCurrency(bill.currency || 'USD');
      setNotes(bill.notes || '');
      setItems(
        bill.items && bill.items.length > 0
          ? bill.items.map((it) => ({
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
      setPurchaseOrderId('');
      setDueDate('');
      setCurrency('USD');
      setNotes('');
      setItems([emptyLineItem()]);
    }
    setErrors({});
  }, [bill, isOpen]);

  const handleOrderSelect = async (poId: string) => {
    setPurchaseOrderId(poId);
    if (!poId || bill) return;
    try {
      const detail = await purchaseOrdersApi.getById(poId);
      setSupplierId(detail.supplierId);
      if (detail.currency) setCurrency(detail.currency);
      if (detail.items && detail.items.length > 0) {
        setItems(
          detail.items.map((it) => ({
            itemDescription: it.itemDescription,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            taxRate: it.taxRate,
            discount: it.discount,
          }))
        );
      }
    } catch {
      // Ignore prefill errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = supplierBillFormSchema.safeParse({
      supplierId,
      purchaseOrderId,
      dueDate,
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

    const payload: CreateSupplierBillInput = {
      supplierId: result.data.supplierId,
      purchaseOrderId: result.data.purchaseOrderId || null,
      dueDate: result.data.dueDate ? new Date(result.data.dueDate).toISOString() : null,
      currency: result.data.currency,
      notes: result.data.notes || null,
      items: result.data.items,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save supplier bill',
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
      title={bill ? `Edit Supplier Bill (${bill.billNumber})` : 'New Supplier Bill'}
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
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
              Supplier *
            </label>
            <select
              style={selectStyle}
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              required
            >
              <option value="">Select Supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.supplierCode})
                </option>
              ))}
            </select>
            {errors.supplierId && (
              <span style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{errors.supplierId}</span>
            )}
          </div>

          {!bill && (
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
                Purchase Order
              </label>
              <select
                style={selectStyle}
                value={purchaseOrderId}
                onChange={(e) => handleOrderSelect(e.target.value)}
              >
                <option value="">None (Direct Bill)</option>
                {purchaseOrders.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.orderNumber} ({po.status})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Input
            label="Currency"
            maxLength={3}
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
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
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ ...selectStyle, resize: 'vertical', fontFamily: 'inherit' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {bill ? 'Save Changes' : 'Create Bill'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
