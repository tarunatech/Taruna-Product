import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Followup, FollowupPriority } from '../types/crm.types';
import { createFollowupSchema, followupPriorityList } from '../schemas/crm.schema';

interface FollowupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
  followup?: Followup | null;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  isLoading?: boolean;
}

export const FollowupModal: React.FC<FollowupModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  followup,
  leadId,
  opportunityId,
  customerId,
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    title: '',
    scheduledAt: '',
    priority: 'MEDIUM' as FollowupPriority,
    notes: '',
    leadId: leadId || '',
    opportunityId: opportunityId || '',
    customerId: customerId || '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (followup) {
      setFormData({
        title: followup.title || '',
        scheduledAt: followup.scheduledAt ? followup.scheduledAt.substring(0, 16) : '',
        priority: followup.priority || 'MEDIUM',
        notes: followup.notes || '',
        leadId: followup.leadId || leadId || '',
        opportunityId: followup.opportunityId || opportunityId || '',
        customerId: followup.customerId || customerId || '',
      });
    } else {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().substring(0, 16);
      setFormData({
        title: '',
        scheduledAt: tomorrow,
        priority: 'MEDIUM',
        notes: '',
        leadId: leadId || '',
        opportunityId: opportunityId || '',
        customerId: customerId || '',
      });
    }
    setErrors({});
  }, [followup, leadId, opportunityId, customerId, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = createFollowupSchema.safeParse({
      ...formData,
      leadId: formData.leadId || undefined,
      opportunityId: formData.opportunityId || undefined,
      customerId: formData.customerId || undefined,
    });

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
      setErrors({ form: err.response?.data?.message || err.message || 'Failed to schedule follow-up' });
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
    <Modal isOpen={isOpen} onClose={onClose} title={followup ? 'Edit Follow-up Task' : 'Schedule Next Follow-up'}>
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
          label="Task Action / Title *"
          placeholder="e.g. Call CFO for final contract sign-off"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          error={errors.title}
          required
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Due Date & Time *
            </label>
            <input
              type="datetime-local"
              style={selectStyle}
              value={formData.scheduledAt}
              onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })}
              required
            />
            {errors.scheduledAt && (
              <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{errors.scheduledAt}</span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Priority Level
            </label>
            <select
              style={selectStyle}
              value={formData.priority}
              onChange={(e) =>
                setFormData({ ...formData, priority: e.target.value as FollowupPriority })
              }
            >
              {followupPriorityList.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Notes / Agenda
          </label>
          <textarea
            rows={3}
            style={{ ...selectStyle, resize: 'vertical' }}
            placeholder="Key discussion points, prepared documents..."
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
            {followup ? 'Update Task' : 'Schedule Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
