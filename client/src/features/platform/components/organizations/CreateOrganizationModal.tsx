import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { createOrganizationFormSchema } from '../../schemas/platform.schema';
import { CreateOrganizationInput } from '../../types/platform.types';

interface CreateOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateOrganizationInput) => Promise<unknown>;
  isLoading?: boolean;
}

export const CreateOrganizationModal: React.FC<CreateOrganizationModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    currency: 'USD',
    timezone: 'UTC',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      setFormData({ name: '', slug: '', currency: 'USD', timezone: 'UTC' });
      setErrors({});
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = createOrganizationFormSchema.safeParse(formData);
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
        name: result.data.name,
        slug: result.data.slug || undefined,
        currency: result.data.currency,
        timezone: result.data.timezone,
      });
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to create organization',
      });
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Workspace / Organization">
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

        <Input
          label="Organization Name *"
          placeholder="e.g. Taruna Enterprise HQ"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          error={errors.name}
          required
        />

        <Input
          label="Workspace Slug (Optional)"
          placeholder="taruna-enterprise-hq"
          helperText="Lowercase letters, numbers, and hyphens only. Auto-generated if left blank."
          value={formData.slug}
          onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase() })}
          error={errors.slug}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Currency *"
            maxLength={3}
            placeholder="USD"
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })}
            error={errors.currency}
            required
          />
          <Input
            label="Timezone *"
            placeholder="UTC"
            value={formData.timezone}
            onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
            error={errors.timezone}
            required
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            Create Organization
          </Button>
        </div>
      </form>
    </Modal>
  );
};
