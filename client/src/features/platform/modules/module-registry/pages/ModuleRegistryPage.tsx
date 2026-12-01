import React from 'react';
import { Package } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { usePlatformModules } from '../../../hooks/usePlatformModules';

export const ModuleRegistryPage: React.FC = () => {
  const { data: modules = [], isLoading, isError, error } = usePlatformModules();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Platform Module Registry
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
          Read-only runtime inspection of modules registered with the Platform Module Registry.
        </p>
      </div>

      {isLoading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading registered modules...
        </div>
      ) : isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to inspect module registry: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : modules.length === 0 ? (
        <Card style={{ padding: '2.5rem', textAlign: 'center' }}>
          <Package size={28} color="var(--text-muted)" style={{ margin: '0 auto 0.65rem' }} />
          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.35rem' }}>
            No Modules Registered in Runtime Registry
          </h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', maxWidth: '480px', margin: '0 auto' }}>
            <code>GET /api/v1/platform/modules</code> returned 0 registered runtime modules. Core ERP domains (CRM, Sales) are currently mounted directly.
          </p>
        </Card>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
          {modules.map((mod) => (
            <Card key={mod.id} style={{ padding: '1.1rem 1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.98rem' }}>{mod.name}</span>
                <Badge variant="primary">{mod.status}</Badge>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                {mod.id} • v{mod.version}
              </div>
              {mod.description && (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{mod.description}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
