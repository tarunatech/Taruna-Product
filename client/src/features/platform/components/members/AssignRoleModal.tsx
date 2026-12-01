import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { assignMemberRoleFormSchema } from '../../schemas/platform.schema';
import { OrganizationMember, Role } from '../../types/platform.types';

interface AssignRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: OrganizationMember | null;
  roles: Role[];
  onSubmit: (membershipId: string, roleId: string) => Promise<unknown>;
  isLoading?: boolean;
}

export const AssignRoleModal: React.FC<AssignRoleModalProps> = ({
  isOpen,
  onClose,
  member,
  roles,
  onSubmit,
  isLoading = false,
}) => {
  const [roleId, setRoleId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const assignedIds = new Set((member?.roles || []).map((r) => r.id));
  const availableRoles = roles.filter((r) => !assignedIds.has(r.id));

  useEffect(() => {
    if (isOpen) {
      setRoleId(availableRoles[0]?.id || '');
      setError(null);
    }
  }, [isOpen, member?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) return;
    setError(null);

    const result = assignMemberRoleFormSchema.safeParse({ roleId });
    if (!result.success) {
      setError(result.error.errors[0]?.message || 'Please select a role');
      return;
    }

    try {
      await onSubmit(member.id, result.data.roleId);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to assign role');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={member ? `Assign Role to ${member.user.firstName} ${member.user.lastName}` : 'Assign Role'}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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

        {availableRoles.length === 0 ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            This member already has all available organization roles assigned.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Select Role *
            </label>
            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              required
              style={{
                padding: '0.65rem 0.9rem',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.95rem',
                outline: 'none',
                width: '100%',
              }}
            >
              <option value="">-- Choose a role --</option>
              {availableRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} {r.isSystem ? '(System)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {availableRoles.length > 0 && (
            <Button type="submit" isLoading={isLoading}>
              Assign Role
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
};
