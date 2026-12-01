import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { PurchaseLineItemInput } from '../types/purchase.types';
import { formatPurchaseCurrency } from '../utils/formatters';

interface PurchaseLineItemsEditorProps {
  items: PurchaseLineItemInput[];
  onChange: (items: PurchaseLineItemInput[]) => void;
  currency?: string;
  error?: string;
}

export const PurchaseLineItemsEditor: React.FC<PurchaseLineItemsEditorProps> = ({
  items,
  onChange,
  currency = 'USD',
  error,
}) => {
  const handleAdd = () => {
    onChange([
      ...items,
      { itemDescription: '', quantity: 1, unitPrice: 0, taxRate: 0, discount: 0 },
    ]);
  };

  const handleRemove = (index: number) => {
    if (items.length <= 1) return;
    onChange(items.filter((_, idx) => idx !== index));
  };

  const handleFieldChange = (
    index: number,
    field: keyof PurchaseLineItemInput,
    value: string | number
  ) => {
    const next = items.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    onChange(next);
  };

  const computeTotals = () => {
    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;

    items.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const taxRate = Number(item.taxRate) || 0;
      const discount = Number(item.discount) || 0;

      const lineSub = qty * price;
      const lineBase = Math.max(0, lineSub - discount);
      const lineTax = lineBase * (taxRate / 100);

      subtotal += lineSub;
      discountTotal += discount;
      taxTotal += lineTax;
    });

    const grandTotal = Math.max(0, subtotal - discountTotal + taxTotal);
    return { subtotal, discountTotal, taxTotal, grandTotal };
  };

  const totals = computeTotals();

  const inputStyle: React.CSSProperties = {
    padding: '0.45rem 0.6rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: '6px',
    fontSize: '0.85rem',
    width: '100%',
    outline: 'none',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          Line Items *
        </label>
        <Button type="button" variant="outline" size="sm" onClick={handleAdd}>
          <Plus size={14} /> Add Item
        </Button>
      </div>

      {error && <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{error}</span>}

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
              <th style={{ padding: '0.55rem 0.6rem', textAlign: 'left', minWidth: '180px' }}>Description</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'right', width: '75px' }}>Qty</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'right', width: '95px' }}>Unit Price</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'right', width: '75px' }}>Tax %</th>
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'right', width: '85px' }}>Discount</th>
              <th style={{ padding: '0.55rem 0.6rem', textAlign: 'right', width: '100px' }}>Line Total</th>
              <th style={{ padding: '0.55rem 0.4rem', width: '40px' }} />
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const qty = Number(item.quantity) || 0;
              const price = Number(item.unitPrice) || 0;
              const taxRate = Number(item.taxRate) || 0;
              const discount = Number(item.discount) || 0;
              const lineBase = Math.max(0, qty * price - discount);
              const lineTotal = lineBase + lineBase * (taxRate / 100);

              return (
                <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.45rem 0.6rem' }}>
                    <input
                      type="text"
                      placeholder="Item description"
                      value={item.itemDescription}
                      onChange={(e) => handleFieldChange(idx, 'itemDescription', e.target.value)}
                      style={inputStyle}
                      required
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.45rem' }}>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={item.quantity}
                      onChange={(e) => handleFieldChange(idx, 'quantity', Number(e.target.value))}
                      style={{ ...inputStyle, textAlign: 'right' }}
                      required
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.45rem' }}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => handleFieldChange(idx, 'unitPrice', Number(e.target.value))}
                      style={{ ...inputStyle, textAlign: 'right' }}
                      required
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.45rem' }}>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={item.taxRate}
                      onChange={(e) => handleFieldChange(idx, 'taxRate', Number(e.target.value))}
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.45rem' }}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.discount}
                      onChange={(e) => handleFieldChange(idx, 'discount', Number(e.target.value))}
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.6rem', textAlign: 'right', fontWeight: 600 }}>
                    {formatPurchaseCurrency(lineTotal, currency)}
                  </td>
                  <td style={{ padding: '0.45rem 0.4rem', textAlign: 'center' }}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={items.length <= 1}
                      onClick={() => handleRemove(idx)}
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '1.5rem',
          fontSize: '0.84rem',
          color: 'var(--text-secondary)',
          paddingTop: '0.25rem',
        }}
      >
        <span>Subtotal: {formatPurchaseCurrency(totals.subtotal, currency)}</span>
        <span>Discount: -{formatPurchaseCurrency(totals.discountTotal, currency)}</span>
        <span>Tax: {formatPurchaseCurrency(totals.taxTotal, currency)}</span>
        <strong style={{ color: 'var(--text-primary)' }}>
          Total: {formatPurchaseCurrency(totals.grandTotal, currency)}
        </strong>
      </div>
    </div>
  );
};
