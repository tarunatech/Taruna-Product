import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { createFeatureSchema } from '../schemas/featureSchema';
import { CreateFeatureInput, FeatureItem } from '../types/featureTypes';

interface FeatureFormProps {
  initialData?: FeatureItem | null;
  onSubmit: (data: CreateFeatureInput) => Promise<void>;
  isLoading?: boolean;
}

export const FeatureForm: React.FC<FeatureFormProps> = ({ initialData, onSubmit, isLoading }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE' | 'PENDING' | 'ARCHIVED'>('ACTIVE');
  const [errors, setErrors] = useState<{ title?: string; description?: string; form?: string }>({});

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title);
      setDescription(initialData.description);
      setStatus(initialData.status);
    } else {
      setTitle('');
      setDescription('');
      setStatus('ACTIVE');
    }
  }, [initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const validation = createFeatureSchema.safeParse({ title, description, status });
    if (!validation.success) {
      const fieldErrors: { [key: string]: string } = {};
      validation.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    try {
      await onSubmit({ title, description, status });
    } catch (err: any) {
      setErrors({ form: err.response?.data?.message || 'Failed to save feature item.' });
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {errors.form && (
        <div style={{ padding: '0.75rem', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', borderRadius: 'var(--radius-md)' }}>
          {errors.form}
        </div>
      )}

      <Input
        label="Title"
        placeholder="Feature Title (e.g., Inventory Tracking)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
        required
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
          Description
        </label>
        <textarea
          style={{
            padding: '0.65rem 0.9rem',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: errors.description ? '1px solid var(--danger)' : '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.95rem',
            minHeight: '80px',
            outline: 'none',
          }}
          placeholder="Brief description of the feature item..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />
        {errors.description && (
          <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{errors.description}</span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
          Status
        </label>
        <select
          value={status}
          onChange={(e: any) => setStatus(e.target.value)}
          style={{
            padding: '0.65rem 0.9rem',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            outline: 'none',
          }}
        >
          <option value="ACTIVE">ACTIVE</option>
          <option value="PENDING">PENDING</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </div>

      <Button type="submit" isLoading={isLoading} style={{ marginTop: '0.5rem' }}>
        {initialData ? 'Update Item' : 'Create Item'}
      </Button>
    </form>
  );
};
