import React, { useState, useEffect, useMemo } from 'react';
import { Shield, Lock } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { Permission, Role } from '../../types/platform.types';

interface RolePermissionMatrixProps {
  isOpen: boolean;
  onClose: () => void;
  role: Role | null;
  catalog: Permission[];
  isLoadingCatalog?: boolean;
  onSave: (roleId: string, permissions: string[]) => Promise<unknown>;
  isSaving?: boolean;
}

export const RolePermissionMatrix: React.FC<RolePermissionMatrixProps> = ({
  isOpen,
  onClose,
  role,
  catalog,
  isLoadingCatalog = false,
  onSave,
  isSaving = false,
}) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (role) {
      setSelected(new Set(role.permissions || []));
    } else {
      setSelected(new Set());
    }
    setError(null);
  }, [role, isOpen]);

  const groupedByModule = useMemo(() => {
    const groups: Record<string, Record<string, Permission[]>> = {};
    catalog.forEach((perm) => {
      const mod = perm.module || 'general';
      const res = perm.resource || 'general';
      if (!groups[mod]) groups[mod] = {};
      if (!groups[mod][res]) groups[mod][res] = [];
      groups[mod][res].push(perm);
    });
    return groups;
  }, [catalog]);

  const { isOwner } = usePermissions();
  const isLocked = role?.slug === 'owner' || (Boolean(role?.isSystem) && !isOwner);

  const toggleKey = (key: string) => {
    if (isLocked) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleModule = (perms: Permission[]) => {
    if (isLocked) return;
    const keys = perms.map((p) => p.key);
    const allSelected = keys.every((k) => selected.has(k));
    setSelected((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => {
        if (allSelected) next.delete(k);
        else next.add(k);
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (!role || isLocked) return;
    setError(null);
    try {
      await onSave(role.id, Array.from(selected));
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to update permissions');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={role ? `Permissions Matrix — ${role.name}` : 'Role Permissions'}
      maxWidth="780px"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {isLocked && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.7rem 0.9rem',
              backgroundColor: 'var(--primary-light)',
              color: 'var(--primary)',
              borderRadius: '8px',
              fontSize: '0.84rem',
            }}
          >
            <Lock size={15} />
            <span>The Owner system role retains all platform permissions and cannot be restricted.</span>
          </div>
        )}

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

        {isLoadingCatalog ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading permission catalog...
          </div>
        ) : catalog.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            No permissions found in catalog.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '55vh', overflowY: 'auto', paddingRight: '0.25rem' }}>
            {Object.entries(groupedByModule).map(([moduleName, resources]) => {
              const modulePerms = Object.values(resources).flat();
              const allChecked = modulePerms.every((p) => selected.has(p.key));

              return (
                <div
                  key={moduleName}
                  style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.65rem 0.9rem',
                      backgroundColor: 'var(--bg-card)',
                      borderBottom: '1px solid var(--border-color)',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.88rem', textTransform: 'uppercase' }}>
                      <Shield size={14} color="var(--primary)" />
                      {moduleName}
                    </span>

                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => toggleModule(modulePerms)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {allChecked ? 'Deselect All' : 'Select All'}
                      </button>
                    )}
                  </div>

                  <div style={{ padding: '0.75rem 0.9rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {Object.entries(resources).map(([resourceName, perms]) => (
                      <div key={resourceName}>
                        <div
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                            textTransform: 'uppercase',
                            marginBottom: '0.4rem',
                          }}
                        >
                          {resourceName}
                        </div>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                            gap: '0.5rem',
                          }}
                        >
                          {perms.map((perm) => {
                            const checked = selected.has(perm.key);
                            return (
                              <label
                                key={perm.key}
                                title={perm.description || perm.key}
                                style={{
                                  display: 'flex',
                                  alignItems: 'flex-start',
                                  gap: '0.5rem',
                                  padding: '0.45rem 0.6rem',
                                  borderRadius: '7px',
                                  border: '1px solid var(--border-color)',
                                  backgroundColor: checked ? 'var(--primary-light)' : 'var(--bg-secondary)',
                                  cursor: isLocked ? 'not-allowed' : 'pointer',
                                  fontSize: '0.8rem',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={isLocked}
                                  onChange={() => toggleKey(perm.key)}
                                  style={{ marginTop: '2px', accentColor: 'var(--primary)' }}
                                />
                                <div>
                                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                    {perm.name}
                                  </div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                    {perm.key}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <strong>{selected.size}</strong> permission(s) selected
          </span>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <Button type="button" variant="secondary" onClick={onClose}>
              {isLocked ? 'Close' : 'Cancel'}
            </Button>
            {!isLocked && (
              <Button type="button" isLoading={isSaving} onClick={handleSave}>
                Save Permissions
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
