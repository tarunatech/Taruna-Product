import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Lead, ConvertLeadInput } from '../types/crm.types';

interface LeadConvertModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConvert: (data: ConvertLeadInput) => Promise<void>;
  lead: Lead | null;
  isLoading?: boolean;
}

export const LeadConvertModal: React.FC<LeadConvertModalProps> = ({
  isOpen,
  onClose,
  onConvert,
  lead,
  isLoading = false,
}) => {
  const [createCustomer, setCreateCustomer] = useState(true);
  const [customerName, setCustomerName] = useState('');
  const [createContact, setCreateContact] = useState(true);
  const [contactName, setContactName] = useState('');
  const [createOpportunity, setCreateOpportunity] = useState(true);
  const [opportunityName, setOpportunityName] = useState('');
  const [opportunityValue, setOpportunityValue] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (lead) {
      setCustomerName(lead.companyName || `${lead.firstName} ${lead.lastName || ''}`.trim() || 'New Customer');
      setContactName(`${lead.firstName} ${lead.lastName || ''}`.trim());
      setOpportunityName(`${lead.title || 'Deal'} - Opportunity`);
      setOpportunityValue(lead.estimatedValue || 0);
    }
    setError(null);
  }, [lead, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      await onConvert({
        createCustomer,
        customerName: createCustomer ? customerName : undefined,
        createContact,
        contactName: createContact ? contactName : undefined,
        createOpportunity,
        opportunityName: createOpportunity ? opportunityName : undefined,
        opportunityValue: createOpportunity ? opportunityValue : undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Lead conversion failed');
    }
  };

  if (!lead) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Convert Lead to Account & Deal">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Converting <strong>{lead.title}</strong> ({lead.leadNumber}) will mark the lead as{' '}
          <strong style={{ color: 'var(--success)' }}>WON</strong> and generate downstream accounts:
        </p>

        {error && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: 'var(--danger-light)',
              color: 'var(--danger)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.85rem',
            }}
          >
            {error}
          </div>
        )}

        {/* 1. Customer Option */}
        <div
          style={{
            padding: '1rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={createCustomer}
              onChange={(e) => setCreateCustomer(e.target.checked)}
            />
            Create Customer Profile
          </label>
          {createCustomer && (
            <div style={{ marginTop: '0.75rem' }}>
              <Input
                label="Customer / Organization Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </div>
          )}
        </div>

        {/* 2. Contact Option */}
        <div
          style={{
            padding: '1rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={createContact}
              onChange={(e) => setCreateContact(e.target.checked)}
            />
            Create Primary Contact
          </label>
          {createContact && (
            <div style={{ marginTop: '0.75rem' }}>
              <Input
                label="Contact Full Name *"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
              />
            </div>
          )}
        </div>

        {/* 3. Opportunity Option */}
        <div
          style={{
            padding: '1rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={createOpportunity}
              onChange={(e) => setCreateOpportunity(e.target.checked)}
            />
            Create Sales Opportunity / Deal
          </label>
          {createOpportunity && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
              <Input
                label="Opportunity Name *"
                value={opportunityName}
                onChange={(e) => setOpportunityName(e.target.value)}
                required
              />
              <Input
                label="Expected Deal Value"
                type="number"
                min={0}
                value={opportunityValue}
                onChange={(e) => setOpportunityValue(parseFloat(e.target.value) || 0)}
              />
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            marginTop: '0.5rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <Button variant="ghost" type="button" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" isLoading={isLoading}>
            Confirm & Convert Lead
          </Button>
        </div>
      </form>
    </Modal>
  );
};
