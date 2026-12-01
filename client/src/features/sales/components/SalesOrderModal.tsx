import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { LineItemsEditor, LineItemDraft } from './LineItemsEditor';
import { CreateSalesOrderInput, Customer, SalesOrder } from '../types/sales.types';
import { salesOrderFormSchema } from '../schemas/sales.schema';

interface SalesOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateSalesOrderInput) => Promise<void>;
  order?: SalesOrder | null;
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

export const SalesOrderModal: React.FC<SalesOrderModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  order,
  customers,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    customerId: '',
    quotationId: '',
    orderDate: new Date().toISOString().substring(0, 10),
    deliveryDate: '',
    currency: 'USD',
    shippingAddress: '',
    billingAddress: '',
    notes: '',
    terms: '',
    items: [emptyItem()],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (order) {
      setFormData({
        customerId: order.customerId || '',
        quotationId: order.quotationId || '',
        orderDate: order.orderDate
          ? new Date(order.orderDate).toISOString().substring(0, 10)
          : new Date().toISOString().substring(0, 10),
        deliveryDate: order.deliveryDate
          ? new Date(order.deliveryDate).toISOString().substring(0, 10)
          : '',
        currency: order.currency || 'USD',
        shippingAddress: order.shippingAddress || '',
        billingAddress: order.billingAddress || '',
        notes: order.notes || '',
        terms: order.terms || '',
        items:
          order.items && order.items.length > 0
            ? order.items.map((item) => ({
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
        quotationId: '',
        orderDate: new Date().toISOString().substring(0, 10),
        deliveryDate: '',
        currency: 'USD',
        shippingAddress: '',
        billingAddress: '',
        notes: '',
        terms: '',
        items: [emptyItem()],
      });
    }
    setErrors({});
  }, [order, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = salesOrderFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreateSalesOrderInput = {
      customerId: result.data.customerId,
      quotationId: result.data.quotationId || null,
      orderDate: result.data.orderDate ? new Date(result.data.orderDate).toISOString() : undefined,
      deliveryDate: result.data.deliveryDate
        ? new Date(result.data.deliveryDate).toISOString()
        : null,
      currency: result.data.currency,
      shippingAddress: result.data.shippingAddress || null,
      billingAddress: result.data.billingAddress || null,
      notes: result.data.notes || null,
      terms: result.data.terms || null,
      items: result.data.items,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save sales order',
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
      title={order ? `Edit Sales Order (${order.orderNumber})` : 'Create Sales Order'}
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
          {!order && (
            <Input
              label="Order Date"
              type="date"
              value={formData.orderDate}
              onChange={(e) => setFormData({ ...formData, orderDate: e.target.value })}
              error={errors.orderDate}
            />
          )}
          <Input
            label="Expected Delivery Date"
            type="date"
            value={formData.deliveryDate}
            onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
            error={errors.deliveryDate}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Shipping Address"
            placeholder="Delivery destination"
            value={formData.shippingAddress}
            onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
            error={errors.shippingAddress}
          />
          <Input
            label="Billing Address"
            placeholder="Invoice billing address"
            value={formData.billingAddress}
            onChange={(e) => setFormData({ ...formData, billingAddress: e.target.value })}
            error={errors.billingAddress}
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
            placeholder="Order notes"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            error={errors.notes}
          />
          <Input
            label="Terms"
            placeholder="Delivery & payment terms"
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
            {order ? 'Save Sales Order' : 'Create Sales Order'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
