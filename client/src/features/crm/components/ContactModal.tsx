import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Contact } from '../types/crm.types';
import { createContactSchema } from '../schemas/crm.schema';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
  contact?: Contact | null;
  customerId?: string;
  isLoading?: boolean;
}

export const ContactModal: React.FC<ContactModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  contact,
  customerId = '',
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    customerId: customerId,
    name: '',
    email: '',
    phone: '',
    roleTitle: '',
    department: '',
    isPrimary: false,
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (contact) {
      setFormData({
        customerId: contact.customerId || customerId,
        name: contact.name || '',
        email: contact.email || '',
        phone: contact.phone || '',
        roleTitle: contact.roleTitle || '',
        department: contact.department || '',
        isPrimary: contact.isPrimary || false,
        notes: contact.notes || '',
      });
    } else {
      setFormData({
        customerId: customerId,
        name: '',
        email: '',
        phone: '',
        roleTitle: '',
        department: '',
        isPrimary: false,
        notes: '',
      });
    }
    setErrors({});
  }, [contact, customerId, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = createContactSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    try {
      await onSubmit(result.data);
      onClose();
    } catch (err: any) {
      setErrors({ form: err.response?.data?.message || err.message || 'Failed to save contact' });
    }
  };

  const textareaStyle: React.CSSProperties = {
    padding: '0.65rem 0.9rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.95rem',
    outline: 'none',
    width: '100%',
    resize: 'vertical',
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={contact ? 'Edit Contact' : 'New Contact Profile'}>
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

        {!customerId && (
          <Input
            label="Customer Account ID *"
            placeholder="Customer UUID"
            value={formData.customerId}
            onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
            error={errors.customerId}
            required
          />
        )}

        <Input
          label="Full Name *"
          placeholder="Sarah Connor"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          error={errors.name}
          required
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Email"
            type="email"
            placeholder="sarah@company.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            error={errors.email}
          />
          <Input
            label="Phone"
            placeholder="+1 555-0144"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            error={errors.phone}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Job / Role Title"
            placeholder="Procurement Director"
            value={formData.roleTitle}
            onChange={(e) => setFormData({ ...formData, roleTitle: e.target.value })}
            error={errors.roleTitle}
          />
          <Input
            label="Department"
            placeholder="Operations"
            value={formData.department}
            onChange={(e) => setFormData({ ...formData, department: e.target.value })}
            error={errors.department}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
          <input
            type="checkbox"
            checked={formData.isPrimary}
            onChange={(e) => setFormData({ ...formData, isPrimary: e.target.checked })}
          />
          <strong>Set as primary contact for account</strong>
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Notes
          </label>
          <textarea
            rows={2}
            style={textareaStyle}
            placeholder="Special preferences, working hours..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            marginTop: '0.75rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <Button variant="ghost" type="button" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" isLoading={isLoading}>
            {contact ? 'Save Contact' : 'Create Contact'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
