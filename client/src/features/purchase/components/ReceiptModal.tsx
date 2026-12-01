import React, { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  ReceiptDetail,
  Supplier,
  PurchaseOrderListItem,
  ReceiptItemInput,
  CreateReceiptInput,
} from '../types/purchase.types';
import { receiptFormSchema } from '../schemas/purchase.schema';
import { purchaseOrdersApi } from '../api/purchaseOrdersApi';
import { toDateInputValue, formatPurchaseCurrency } from '../utils/formatters';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateReceiptInput) => Promise<void>;
  receipt?: ReceiptDetail | null;
  suppliers?: Supplier[];
  purchaseOrders?: PurchaseOrderListItem[];
  isLoading?: boolean;
}

const emptyItem = (): ReceiptItemInput => ({
  itemDescription: '',
  quantityOrdered: 0,
  quantityReceived: 1,
  unitPrice: 0,
});

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  receipt,
  suppliers = [],
  purchaseOrders = [],
  isLoading = false,
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [receiptDate, setReceiptDate] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ReceiptItemInput[]>([emptyItem()]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (receipt) {
      setSupplierId(receipt.supplierId || '');
      setPurchaseOrderId(receipt.purchaseOrderId || '');
      setReceiptDate(toDateInputValue(receipt.receiptDate));
      setCurrency(receipt.currency || 'USD');
      setNotes(receipt.notes || '');
      setItems(
        receipt.items && receipt.items.length > 0
          ? receipt.items.map((it) => ({
              itemDescription: it.itemDescription,
              quantityOrdered: it.quantityOrdered,
              quantityReceived: it.quantityReceived,
              unitPrice: it.unitPrice,
            }))
          : [emptyItem()]
      );
    } else {
      setSupplierId('');
      setPurchaseOrderId('');
      setReceiptDate(new Date().toISOString().slice(0, 10));
      setCurrency('USD');
      setNotes('');
      setItems([emptyItem()]);
    }
    setErrors({});
  }, [receipt, isOpen]);

  const handleOrderSelect = async (poId: string) => {
    setPurchaseOrderId(poId);
    if (!poId || receipt) return;
    try {
      const detail = await purchaseOrdersApi.getById(poId);
      setSupplierId(detail.supplierId);
      if (detail.currency) setCurrency(detail.currency);
      if (detail.items && detail.items.length > 0) {
        setItems(
          detail.items.map((it) => ({
            itemDescription: it.itemDescription,
            quantityOrdered: it.quantity,
            quantityReceived: it.quantity,
            unitPrice: it.unitPrice,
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

    const result = receiptFormSchema.safeParse({
      supplierId,
      purchaseOrderId,
      receiptDate,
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

    const payload: CreateReceiptInput = {
      supplierId: result.data.supplierId,
      purchaseOrderId: result.data.purchaseOrderId || null,
      receiptDate: result.data.receiptDate ? new Date(result.data.receiptDate).toISOString() : null,
      currency: result.data.currency,
      notes: result.data.notes || null,
      items: result.data.items,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save goods receipt',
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

  const cellInputStyle: React.CSSProperties = {
    padding: '0.45rem 0.6rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: '6px',
    fontSize: '0.85rem',
    width: '100%',
    outline: 'none',
  };

  const totalAmount = items.reduce(
    (sum, it) => sum + (Number(it.quantityReceived) || 0) * (Number(it.unitPrice) || 0),
    0
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={receipt ? `Edit Receipt (${receipt.receiptNumber})` : 'New Goods Receipt (GRN)'}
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

          {!receipt && (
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
                <option value="">None (Direct Receipt)</option>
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
            label="Receipt Date"
            type="date"
            value={receiptDate}
            onChange={(e) => setReceiptDate(e.target.value)}
          />
          <Input
            label="Currency"
            maxLength={3}
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Received Items *
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setItems([...items, emptyItem()])}
            >
              <Plus size={14} /> Add Item
            </Button>
          </div>

          <div
            style={{
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              overflowX: 'auto',
              backgroundColor: 'var(--bg-card)',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '0.5rem 0.6rem', textAlign: 'left' }}>Description</th>
                  <th style={{ padding: '0.5rem 0.45rem', textAlign: 'right', width: '90px' }}>Ordered</th>
                  <th style={{ padding: '0.5rem 0.45rem', textAlign: 'right', width: '90px' }}>Received</th>
                  <th style={{ padding: '0.5rem 0.45rem', textAlign: 'right', width: '100px' }}>Unit Price</th>
                  <th style={{ padding: '0.5rem 0.6rem', textAlign: 'right', width: '100px' }}>Total</th>
                  <th style={{ padding: '0.5rem 0.4rem', width: '40px' }} />
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '0.45rem 0.6rem' }}>
                      <input
                        type="text"
                        value={it.itemDescription}
                        onChange={(e) =>
                          setItems(
                            items.map((row, i) =>
                              i === idx ? { ...row, itemDescription: e.target.value } : row
                            )
                          )
                        }
                        style={cellInputStyle}
                        required
                      />
                    </td>
                    <td style={{ padding: '0.45rem 0.45rem' }}>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={it.quantityOrdered}
                        onChange={(e) =>
                          setItems(
                            items.map((row, i) =>
                              i === idx ? { ...row, quantityOrdered: Number(e.target.value) } : row
                            )
                          )
                        }
                        style={{ ...cellInputStyle, textAlign: 'right' }}
                      />
                    </td>
                    <td style={{ padding: '0.45rem 0.45rem' }}>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={it.quantityReceived}
                        onChange={(e) =>
                          setItems(
                            items.map((row, i) =>
                              i === idx ? { ...row, quantityReceived: Number(e.target.value) } : row
                            )
                          )
                        }
                        style={{ ...cellInputStyle, textAlign: 'right' }}
                        required
                      />
                    </td>
                    <td style={{ padding: '0.45rem 0.45rem' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={it.unitPrice}
                        onChange={(e) =>
                          setItems(
                            items.map((row, i) =>
                              i === idx ? { ...row, unitPrice: Number(e.target.value) } : row
                            )
                          )
                        }
                        style={{ ...cellInputStyle, textAlign: 'right' }}
                        required
                      />
                    </td>
                    <td style={{ padding: '0.45rem 0.6rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatPurchaseCurrency(
                        (Number(it.quantityReceived) || 0) * (Number(it.unitPrice) || 0),
                        currency
                      )}
                    </td>
                    <td style={{ padding: '0.45rem 0.4rem', textAlign: 'center' }}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={items.length <= 1}
                        style={{ color: 'var(--danger)' }}
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.88rem', fontWeight: 600 }}>
            Total Received Value: {formatPurchaseCurrency(totalAmount, currency)}
          </div>
        </div>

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
            {receipt ? 'Save Changes' : 'Create Receipt'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
