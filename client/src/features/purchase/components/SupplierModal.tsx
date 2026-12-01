import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Supplier, SupplierStatus, CreateSupplierInput } from '../types/purchase.types';
import { supplierFormSchema, supplierStatusList } from '../schemas/purchase.schema';

interface SupplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateSupplierInput) => Promise<void>;
  supplier?: Supplier | null;
  isLoading?: boolean;
}

export const SupplierModal: React.FC<SupplierModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  supplier,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    supplierCode: '',
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    country: '',
    postalCode: '',
    taxNumber: '',
    bankDetails: '',
    status: 'ACTIVE' as SupplierStatus,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (supplier) {
      setFormData({
        supplierCode: supplier.supplierCode || '',
        name: supplier.name || '',
        email: supplier.email || '',
        phone: supplier.phone || '',
        address: supplier.address || '',
        city: supplier.city || '',
        state: supplier.state || '',
        country: supplier.country || '',
        postalCode: supplier.postalCode || '',
        taxNumber: supplier.taxNumber || '',
        bankDetails: supplier.bankDetails || '',
        status: supplier.status || 'ACTIVE',
      });
    } else {
      setFormData({
        supplierCode: '',
        name: '',
        email: '',
        phone: '',
        address: '',
        city: '',
        state: '',
        country: '',
        postalCode: '',
        taxNumber: '',
        bankDetails: '',
        status: 'ACTIVE',
      });
    }
    setErrors({});
  }, [supplier, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = supplierFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreateSupplierInput = {
      supplierCode: result.data.supplierCode,
      name: result.data.name,
      email: result.data.email,
      status: result.data.status,
      phone: result.data.phone || undefined,
      address: result.data.address || undefined,
      city: result.data.city || undefined,
      state: result.data.state || undefined,
      country: result.data.country || undefined,
      postalCode: result.data.postalCode || undefined,
      taxNumber: result.data.taxNumber || undefined,
      bankDetails: result.data.bankDetails || undefined,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save supplier',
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
      title={supplier ? 'Edit Supplier' : 'Add New Supplier'}
      maxWidth="640px"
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
          <Input
            label="Supplier Code *"
            placeholder="SUP-001"
            value={formData.supplierCode}
            onChange={(e) => setFormData({ ...formData, supplierCode: e.target.value })}
            error={errors.supplierCode}
            required
          />
          <Input
            label="Supplier Name *"
            placeholder="Global Parts Ltd"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={errors.name}
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Email *"
            type="email"
            placeholder="orders@supplier.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            error={errors.email}
            required
          />
          <Input
            label="Phone"
            placeholder="+1 555 0199"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            error={errors.phone}
          />
        </div>

        <Input
          label="Address"
          placeholder="450 Industrial Way"
          value={formData.address}
          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          error={errors.address}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.75rem' }}>
          <Input
            label="City"
            value={formData.city}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
          />
          <Input
            label="State"
            value={formData.state}
            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
          />
          <Input
            label="Country"
            value={formData.country}
            onChange={(e) => setFormData({ ...formData, country: e.target.value })}
          />
          <Input
            label="Postal Code"
            value={formData.postalCode}
            onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Tax Number"
            placeholder="VAT / TIN / GST"
            value={formData.taxNumber}
            onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })}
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
              Status
            </label>
            <select
              style={selectStyle}
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as SupplierStatus })}
            >
              {supplierStatusList.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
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
            Bank Details
          </label>
          <textarea
            rows={2}
            placeholder="Account name, IBAN / SWIFT, routing..."
            value={formData.bankDetails}
            onChange={(e) => setFormData({ ...formData, bankDetails: e.target.value })}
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
            {supplier ? 'Save Changes' : 'Create Supplier'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
