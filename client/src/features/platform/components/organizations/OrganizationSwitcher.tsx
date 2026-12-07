import React, { useState, useRef, useEffect } from 'react';
import { Building2, ChevronDown, Check, Plus } from 'lucide-react';
import { useOrganizations } from '../../hooks/useOrganizations';
import { CreateOrganizationModal } from './CreateOrganizationModal';

export const OrganizationSwitcher: React.FC = () => {
  const {
    organizations,
    activeOrgId,
    switchOrganization,
    createOrganization,
    isCreating,
    isLoadingList,
  } = useOrganizations();

  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeOrg =
    organizations.find((o) => o.id === activeOrgId) || organizations[0] || null;

  return (
    <div ref={containerRef} style={{ position: 'relative', marginBottom: '1.25rem' }}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--sidebar-surface)',
          border: '1px solid var(--sidebar-border)',
          borderRadius: '10px',
          padding: '0.55rem 0.65rem',
          cursor: 'pointer',
          textAlign: 'left',
        }}
        title="Switch active organization"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '6px',
              backgroundColor: 'rgba(255,255,255,0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#D1D5DB',
              flexShrink: 0,
            }}
          >
            <Building2 size={14} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span
              style={{
                color: '#FFFFFF',
                fontSize: '0.78rem',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {isLoadingList
                ? 'Loading workspace...'
                : activeOrg
                ? activeOrg.name
                : 'No Workspace'}
            </span>
            <span style={{ color: 'var(--sidebar-muted)', fontSize: '0.68rem' }}>
              {activeOrg ? `${activeOrg.currency} • Business account` : 'Create an organization'}
            </span>
          </div>
        </div>
        <ChevronDown size={14} color="#9CA3AF" style={{ flexShrink: 0 }} />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 'calc(100% + 6px)',
            backgroundColor: '#252034',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '10px',
            boxShadow: '0 14px 28px rgba(0, 0, 0, 0.45)',
            padding: '0.4rem',
            zIndex: 80,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.2rem',
          }}
        >
          {organizations.length === 0 ? (
            <div style={{ padding: '0.5rem 0.6rem', fontSize: '0.75rem', color: 'var(--sidebar-muted)' }}>
              No organizations found
            </div>
          ) : (
            organizations.map((org) => {
              const isSelected = org.id === activeOrg?.id;
              return (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => {
                    void switchOrganization(org.id).catch(() => {});
                    setOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    padding: '0.48rem 0.55rem',
                    borderRadius: '7px',
                    backgroundColor: isSelected ? 'var(--sidebar-active)' : 'transparent',
                    border: 'none',
                    color: isSelected ? '#FFFFFF' : '#D1D5DB',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span
                    style={{
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {org.name}
                  </span>
                  {isSelected && <Check size={13} color="var(--sidebar-accent)" />}
                </button>
              );
            })
          )}

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: '0.2rem', paddingTop: '0.25rem' }}>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setCreateOpen(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                width: '100%',
                padding: '0.45rem 0.55rem',
                borderRadius: '7px',
                backgroundColor: 'transparent',
                border: 'none',
                color: 'var(--sidebar-accent)',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Plus size={13} />
              <span>Create Workspace</span>
            </button>
          </div>
        </div>
      )}

      <CreateOrganizationModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={createOrganization}
        isLoading={isCreating}
      />
    </div>
  );
};
