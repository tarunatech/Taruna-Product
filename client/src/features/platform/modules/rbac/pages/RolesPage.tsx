import React, { useState } from 'react';
import { Plus, Search, Shield, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useRoles } from '../../../hooks/useRoles';
import { usePermissionCatalog } from '../../../hooks/usePermissions';
import { CreateRoleInput, Role } from '../../../types/platform.types';
import { RoleBadge } from '../../../components/roles/RoleBadge';
import { RoleModal } from '../../../components/roles/RoleModal';
import { RolePermissionMatrix } from '../../../components/roles/RolePermissionMatrix';

export const RolesPage: React.FC = () => {
  const {
    roles,
    isLoading,
    isError,
    error,
    createRole,
    isCreating,
    updateRole,
    isUpdating,
    deleteRole,
    isDeleting,
    setRolePermissions,
    isSettingPermissions,
  } = useRoles();

  const { data: catalog = [], isLoading: isLoadingCatalog } = usePermissionCatalog();
  const { isOwner } = usePermissions();

  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [matrixRole, setMatrixRole] = useState<Role | null>(null);
  const [deletingRole, setDeletingRole] = useState<Role | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredRoles = roles.filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.slug.toLowerCase().includes(search.toLowerCase())
  );

  const handleSaveRole = async (data: CreateRoleInput) => {
    if (editingRole) {
      await updateRole({ id: editingRole.id, name: data.name, description: data.description });
    } else {
      await createRole(data);
    }
  };

  const handleDelete = async () => {
    if (!deletingRole) return;
    setActionError(null);
    try {
      await deleteRole(deletingRole.id);
      setDeletingRole(null);
    } catch (err: any) {
      setActionError(err.response?.data?.message || 'Failed to delete role');
      setDeletingRole(null);
    }
  };

  const columns: Column<Role>[] = [
    {
      header: 'Role',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.name}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.slug}</div>
        </div>
      ),
    },
    {
      header: 'Description',
      render: (r) => r.description || '—',
    },
    {
      header: 'Type',
      render: (r) => <RoleBadge isSystem={r.isSystem} />,
      width: '130px',
    },
    {
      header: 'Permissions',
      render: (r) => (
        <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>
          {r.permissions?.length || 0} assigned
        </span>
      ),
      width: '130px',
    },
    {
      header: 'Actions',
      render: (r) => {
        const canManagePermissions = !r.isSystem || (r.slug !== 'owner' && isOwner);
        return (
          <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
            <RequirePermission permission="platform.role.assign">
              {canManagePermissions ? (
                <Button
                  variant="outline"
                  size="sm"
                  title="Manage Permissions"
                  onClick={() => setMatrixRole(r)}
                >
                  <Shield size={13} /> Permissions
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  title={
                    r.slug === 'owner'
                      ? 'Owner system role permissions are locked'
                      : 'Only an Organization Owner can manage system role permissions'
                  }
                >
                  <Shield size={13} /> Protected
                </Button>
              )}
            </RequirePermission>

            {!r.isSystem && (
              <RequirePermission permission="platform.role.update">
                <Button
                  variant="ghost"
                  size="sm"
                  title="Edit Role"
                  onClick={() => {
                    setEditingRole(r);
                    setIsModalOpen(true);
                  }}
                >
                  <Edit2 size={14} />
                </Button>
              </RequirePermission>
            )}

            {!r.isSystem && (
              <RequirePermission permission="platform.role.delete">
                <Button
                  variant="ghost"
                  size="sm"
                  title="Delete Role"
                  style={{ color: 'var(--danger)' }}
                  onClick={() => setDeletingRole(r)}
                >
                  <Trash2 size={14} />
                </Button>
              </RequirePermission>
            )}
          </div>
        );
      },
      width: '230px',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Roles & Permissions
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Configure organization roles and granular module permissions.
          </p>
        </div>

        <RequirePermission permission="platform.role.create">
          <Button
            onClick={() => {
              setEditingRole(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> Create Role
          </Button>
        </RequirePermission>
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

      <Card style={{ padding: '0.9rem 1.1rem' }}>
        <div style={{ position: 'relative', maxWidth: '380px' }}>
          <Search
            size={15}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            placeholder="Filter roles by name or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.85rem 0.55rem 2.2rem',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.88rem',
              outline: 'none',
            }}
          />
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load roles: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={filteredRoles}
          isLoading={isLoading}
          emptyMessage="No roles found."
        />
      )}

      <RoleModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveRole}
        role={editingRole}
        isLoading={isCreating || isUpdating}
      />

      <RolePermissionMatrix
        isOpen={!!matrixRole}
        onClose={() => setMatrixRole(null)}
        role={matrixRole}
        catalog={catalog}
        isLoadingCatalog={isLoadingCatalog}
        onSave={(roleId, permissions) => setRolePermissions({ id: roleId, permissions })}
        isSaving={isSettingPermissions}
      />

      <Modal
        isOpen={!!deletingRole}
        onClose={() => setDeletingRole(null)}
        title="Delete Custom Role"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
          Are you sure you want to delete role <strong>{deletingRole?.name}</strong>? Members holding this role will lose its permissions.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setDeletingRole(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Delete Role
          </Button>
        </div>
      </Modal>
    </div>
  );
};
