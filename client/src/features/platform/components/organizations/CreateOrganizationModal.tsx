import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { createOrganizationFormSchema } from '../../schemas/platform.schema';
import { CreateOrganizationInput } from '../../types/platform.types';
import {
  DEFAULT_PRODUCT_MODULE_IDS,
  SELECTABLE_PRODUCT_MODULES,
  hasAtLeastOneProductModule,
  toBackendEntitlementPairs,
} from '@/features/onboarding/catalog/erpModules';
import type { OnboardingModuleId } from '@/features/onboarding/types/onboarding.types';
import { clearOnboardingState, getOnboardingState } from '@/features/onboarding/utils/onboardingStorage';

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
  const { user } = useAuth();
  const submitLockRef = useRef(false);
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    currency: 'USD',
    timezone: 'UTC',
  });
  const [selectedModules, setSelectedModules] = useState<OnboardingModuleId[]>(() => {
    const stored = getOnboardingState(user?.id).selectedModules.filter((id) =>
      SELECTABLE_PRODUCT_MODULES.some((m) => m.id === id)
    );
    return stored.length > 0 ? stored : DEFAULT_PRODUCT_MODULE_IDS;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      const stored = getOnboardingState(user?.id).selectedModules.filter((id) =>
        SELECTABLE_PRODUCT_MODULES.some((m) => m.id === id)
      );
      setFormData({ name: '', slug: '', currency: 'USD', timezone: 'UTC' });
      setSelectedModules(stored.length > 0 ? stored : DEFAULT_PRODUCT_MODULE_IDS);
      setErrors({});
    }
  }, [isOpen, user?.id]);

  const toggleModule = (id: OnboardingModuleId) => {
    setSelectedModules((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isLoading) {
      return;
    }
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

    if (!hasAtLeastOneProductModule(selectedModules)) {
      setErrors({ selectedModules: 'Select at least one module for this workspace.' });
      return;
    }

    submitLockRef.current = true;
    try {
      await onSubmit({
        name: result.data.name,
        slug: result.data.slug || undefined,
        currency: result.data.currency,
        timezone: result.data.timezone,
        selectedModules: toBackendEntitlementPairs(selectedModules),
      });
      clearOnboardingState(user?.id);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to create organization',
      });
    } finally {
      submitLockRef.current = false;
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

        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.82rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: '0.45rem',
            }}
          >
            Active Modules *
          </label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '0.45rem',
            }}
          >
            {SELECTABLE_PRODUCT_MODULES.map((mod) => {
              const checked = selectedModules.includes(mod.id);
              return (
                <label
                  key={mod.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.45rem 0.65rem',
                    borderRadius: 'var(--radius-md)',
                    border: checked ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                    backgroundColor: checked ? 'var(--primary-light)' : 'var(--bg-card)',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: checked ? 600 : 400,
                    color: 'var(--text-primary)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModule(mod.id)}
                  />
                  <span>
                    {mod.name}
                    {mod.availabilityStatus === 'preview' ? ' (Preview)' : ''}
                  </span>
                </label>
              );
            })}
          </div>
          {errors.selectedModules && (
            <span style={{ fontSize: '0.78rem', color: 'var(--danger)', display: 'block', marginTop: '0.3rem' }}>
              {errors.selectedModules}
            </span>
          )}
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
