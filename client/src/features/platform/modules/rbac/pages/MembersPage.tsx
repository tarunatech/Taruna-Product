import React, { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useMembers } from '../../../hooks/useMembers';
import { useRoles } from '../../../hooks/useRoles';
import { OrganizationMember } from '../../../types/platform.types';
import { AssignRoleModal } from '../../../components/members/AssignRoleModal';

export const MembersPage: React.FC = () => {
  const {
    members,
    isLoading,
    isError,
    error,
    assignRole,
    isAssigning,
    removeRole,
    isRemoving,
  } = useMembers();

  const { roles } = useRoles();

  const [assignTarget, setAssignTarget] = useState<OrganizationMember | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleRemoveRole = async (membershipId: string, roleId: string) => {
    setActionError(null);
    try {
      await removeRole({ membershipId, roleId });
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to remove role');
    }
  };

  const columns: Column<OrganizationMember>[] = [
    {
      header: 'Member',
      render: (m) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {`${m.user.firstName || ''} ${m.user.lastName || ''}`.trim() || m.user.email}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{m.user.email}</div>
        </div>
      ),
    },
    {
      header: 'Status',
      render: (m) => (
        <Badge variant={m.status === 'ACTIVE' ? 'success' : 'warning'}>{m.status}</Badge>
      ),
      width: '115px',
    },
    {
      header: 'Assigned Roles',
      render: (m) => (
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {m.roles.length === 0 ? (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No roles assigned</span>
          ) : (
            m.roles.map((r) => (
              <span
                key={r.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.2rem 0.55rem',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  backgroundColor: 'var(--primary-light)',
                  color: 'var(--primary)',
                }}
              >
                {r.name}
                <RequirePermission permission="platform.member.remove_role">
                  <button
                    type="button"
                    disabled={isRemoving}
                    title={`Remove ${r.name}`}
                    onClick={() => handleRemoveRole(m.id, r.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: 0,
                    }}
                  >
                    <X size={12} />
                  </button>
                </RequirePermission>
              </span>
            ))
          )}
        </div>
      ),
    },
    {
      header: 'Joined',
      render: (m) => new Date(m.joinedAt).toLocaleDateString(),
      width: '120px',
    },
    {
      header: 'Actions',
      render: (m) => (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <RequirePermission permission="platform.member.assign_role">
            <Button variant="outline" size="sm" onClick={() => setAssignTarget(m)}>
              <UserPlus size={13} /> Assign Role
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '145px',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Organization Members
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
          View workspace members and manage their assigned RBAC roles.
        </p>
      </div>

      {actionError && (
        <div
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.88rem',
          }}
        >
          {actionError}
        </div>
      )}

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load members: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={members}
          isLoading={isLoading}
          emptyMessage="No members found in this organization."
        />
      )}

      <AssignRoleModal
        isOpen={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        member={assignTarget}
        roles={roles}
        onSubmit={(membershipId, roleId) => assignRole({ membershipId, roleId })}
        isLoading={isAssigning}
      />
    </div>
  );
};
