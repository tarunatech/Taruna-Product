import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface LineItemDraft {
  itemDescription: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
}

interface LineItemsEditorProps {
  items: LineItemDraft[];
  onChange: (items: LineItemDraft[]) => void;
  currency?: string;
  error?: string;
}

export const LineItemsEditor: React.FC<LineItemsEditorProps> = ({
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

  const handleFieldChange = (index: number, field: keyof LineItemDraft, value: string | number) => {
    const next = items.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    onChange(next);
  };

  const formatCurrency = (val: number) => {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD',
        minimumFractionDigits: 2,
      }).format(val);
    } catch {
      return `$${val.toFixed(2)}`;
    }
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

    const grandTotal = Math.max(0, subtotal - discountTotal) + taxTotal;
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
              <th style={{ padding: '0.55rem 0.45rem', textAlign: 'right', width: '95px' }}>Total</th>
              <th style={{ padding: '0.55rem 0.4rem', width: '40px' }} />
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const lineSub = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
              const lineBase = Math.max(0, lineSub - (Number(item.discount) || 0));
              const lineTotal = lineBase + lineBase * ((Number(item.taxRate) || 0) / 100);

              return (
                <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.45rem 0.5rem' }}>
                    <input
                      type="text"
                      placeholder="Product or service name"
                      value={item.itemDescription}
                      onChange={(e) => handleFieldChange(idx, 'itemDescription', e.target.value)}
                      required
                      style={inputStyle}
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.35rem' }}>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={item.quantity}
                      onChange={(e) => handleFieldChange(idx, 'quantity', Number(e.target.value))}
                      required
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.35rem' }}>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.unitPrice}
                      onChange={(e) => handleFieldChange(idx, 'unitPrice', Number(e.target.value))}
                      required
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.35rem' }}>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={item.taxRate}
                      onChange={(e) => handleFieldChange(idx, 'taxRate', Number(e.target.value))}
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.35rem' }}>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.discount}
                      onChange={(e) => handleFieldChange(idx, 'discount', Number(e.target.value))}
                      style={{ ...inputStyle, textAlign: 'right' }}
                    />
                  </td>
                  <td style={{ padding: '0.45rem 0.45rem', textAlign: 'right', fontWeight: 600 }}>
                    {formatCurrency(lineTotal)}
                  </td>
                  <td style={{ padding: '0.45rem 0.35rem', textAlign: 'center' }}>
                    <button
                      type="button"
                      onClick={() => handleRemove(idx)}
                      disabled={items.length <= 1}
                      title="Remove item"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: items.length <= 1 ? 'not-allowed' : 'pointer',
                        color: items.length <= 1 ? 'var(--text-muted)' : 'var(--danger)',
                        opacity: items.length <= 1 ? 0.4 : 1,
                        padding: '0.2rem',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Live Preview Totals */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '1.25rem',
          fontSize: '0.82rem',
          color: 'var(--text-secondary)',
          padding: '0.4rem 0.5rem',
        }}
      >
        <span>Subtotal: <strong>{formatCurrency(totals.subtotal)}</strong></span>
        <span>Discount: <strong>-{formatCurrency(totals.discountTotal)}</strong></span>
        <span>Tax: <strong>{formatCurrency(totals.taxTotal)}</strong></span>
        <span style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>
          Total: <strong>{formatCurrency(totals.grandTotal)}</strong>
        </span>
      </div>
    </div>
  );
};
