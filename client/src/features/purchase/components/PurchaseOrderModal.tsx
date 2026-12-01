import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  PurchaseOrderDetail,
  PurchaseRequestListItem,
  Supplier,
  PurchaseLineItemInput,
  CreatePurchaseOrderInput,
} from '../types/purchase.types';
import { purchaseOrderFormSchema } from '../schemas/purchase.schema';
import { purchaseRequestsApi } from '../api/purchaseRequestsApi';
import { PurchaseLineItemsEditor } from './PurchaseLineItemsEditor';
import { toDateInputValue } from '../utils/formatters';

interface PurchaseOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreatePurchaseOrderInput) => Promise<void>;
  order?: PurchaseOrderDetail | null;
  suppliers?: Supplier[];
  purchaseRequests?: PurchaseRequestListItem[];
  isLoading?: boolean;
}

const emptyLineItem = (): PurchaseLineItemInput => ({
  itemDescription: '',
  quantity: 1,
  unitPrice: 0,
  taxRate: 0,
  discount: 0,
});

export const PurchaseOrderModal: React.FC<PurchaseOrderModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  order,
  suppliers = [],
  purchaseRequests = [],
  isLoading = false,
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [purchaseRequestId, setPurchaseRequestId] = useState('');
  const [expectedDelivery, setExpectedDelivery] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('');
  const [items, setItems] = useState<PurchaseLineItemInput[]>([emptyLineItem()]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (order) {
      setSupplierId(order.supplierId || '');
      setPurchaseRequestId(order.purchaseRequestId || '');
      setExpectedDelivery(toDateInputValue(order.expectedDelivery));
      setDeliveryAddress(order.deliveryAddress || '');
      setCurrency(order.currency || 'USD');
      setNotes(order.notes || '');
      setTerms(order.terms || '');
      setItems(
        order.items && order.items.length > 0
          ? order.items.map((it) => ({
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
      setPurchaseRequestId('');
      setExpectedDelivery('');
      setDeliveryAddress('');
      setCurrency('USD');
      setNotes('');
      setTerms('');
      setItems([emptyLineItem()]);
    }
    setErrors({});
  }, [order, isOpen]);

  const handleRequestSelect = async (reqId: string) => {
    setPurchaseRequestId(reqId);
    if (!reqId || order) return;
    try {
      const detail = await purchaseRequestsApi.getById(reqId);
      if (detail.supplierId) setSupplierId(detail.supplierId);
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
      // Ignore prefill errors; user can still fill manually
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = purchaseOrderFormSchema.safeParse({
      supplierId,
      purchaseRequestId,
      expectedDelivery,
      deliveryAddress,
      currency: currency.toUpperCase(),
      notes,
      terms,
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

    const payload: CreatePurchaseOrderInput = {
      supplierId: result.data.supplierId,
      purchaseRequestId: result.data.purchaseRequestId || null,
      expectedDelivery: result.data.expectedDelivery
        ? new Date(result.data.expectedDelivery).toISOString()
        : null,
      deliveryAddress: result.data.deliveryAddress || null,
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
        form: err.response?.data?.message || err.message || 'Failed to save purchase order',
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
      title={order ? `Edit Purchase Order (${order.orderNumber})` : 'New Purchase Order'}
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

          {!order && (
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
                Source Purchase Request
              </label>
              <select
                style={selectStyle}
                value={purchaseRequestId}
                onChange={(e) => handleRequestSelect(e.target.value)}
              >
                <option value="">None (Direct PO)</option>
                {purchaseRequests.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.requestNumber} ({pr.status})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', gap: '1rem' }}>
          <Input
            label="Expected Delivery"
            type="date"
            value={expectedDelivery}
            onChange={(e) => setExpectedDelivery(e.target.value)}
          />
          <Input
            label="Delivery Address"
            placeholder="Warehouse / receiving dock"
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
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
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{ ...selectStyle, resize: 'vertical', fontFamily: 'inherit' }}
            />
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
              Terms
            </label>
            <textarea
              rows={2}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              style={{ ...selectStyle, resize: 'vertical', fontFamily: 'inherit' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {order ? 'Save Changes' : 'Create Purchase Order'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
