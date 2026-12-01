import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Opportunity, OpportunityStage } from '../types/crm.types';
import { createOpportunitySchema, opportunityStageList } from '../schemas/crm.schema';

interface OpportunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
  opportunity?: Opportunity | null;
  isLoading?: boolean;
}

export const OpportunityModal: React.FC<OpportunityModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  opportunity,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    name: '',
    stage: 'QUALIFICATION' as OpportunityStage,
    expectedValue: 0,
    probability: 20,
    currency: 'USD',
    expectedCloseDate: '',
    description: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (opportunity) {
      setFormData({
        name: opportunity.name || '',
        stage: opportunity.stage || 'QUALIFICATION',
        expectedValue: opportunity.expectedValue || 0,
        probability: opportunity.probability || 20,
        currency: opportunity.currency || 'USD',
        expectedCloseDate: opportunity.expectedCloseDate
          ? opportunity.expectedCloseDate.substring(0, 10)
          : '',
        description: opportunity.description || '',
      });
    } else {
      setFormData({
        name: '',
        stage: 'QUALIFICATION',
        expectedValue: 0,
        probability: 20,
        currency: 'USD',
        expectedCloseDate: '',
        description: '',
      });
    }
    setErrors({});
  }, [opportunity, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = createOpportunitySchema.safeParse(formData);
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
      setErrors({ form: err.response?.data?.message || err.message || 'Failed to save deal' });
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
    <Modal isOpen={isOpen} onClose={onClose} title={opportunity ? 'Edit Opportunity' : 'New Opportunity / Deal'}>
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
          label="Deal Name *"
          placeholder="e.g. Enterprise License 500 Seats"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          error={errors.name}
          required
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Pipeline Stage
            </label>
            <select
              style={selectStyle}
              value={formData.stage}
              onChange={(e) =>
                setFormData({ ...formData, stage: e.target.value as OpportunityStage })
              }
            >
              {opportunityStageList.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Close Target Date
            </label>
            <input
              type="date"
              style={selectStyle}
              value={formData.expectedCloseDate}
              onChange={(e) => setFormData({ ...formData, expectedCloseDate: e.target.value })}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Expected Deal Value *"
            type="number"
            min={0}
            step="any"
            value={formData.expectedValue}
            onChange={(e) =>
              setFormData({ ...formData, expectedValue: parseFloat(e.target.value) || 0 })
            }
            error={errors.expectedValue}
          />
          <Input
            label="Win Probability (%)"
            type="number"
            min={0}
            max={100}
            value={formData.probability}
            onChange={(e) =>
              setFormData({ ...formData, probability: parseInt(e.target.value, 10) || 0 })
            }
            error={errors.probability}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Notes / Deal Description
          </label>
          <textarea
            rows={3}
            style={{ ...selectStyle, resize: 'vertical' }}
            placeholder="Commercial terms, competitor notes, scope..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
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
            {opportunity ? 'Save Changes' : 'Create Deal'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
