import React from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { AuditLogQuery } from '../../types/platform.types';

interface AuditFiltersProps {
  filters: AuditLogQuery;
  onChange: (next: AuditLogQuery) => void;
  onReset: () => void;
}

export const AuditFilters: React.FC<AuditFiltersProps> = ({ filters, onChange, onReset }) => {
  const inputStyle: React.CSSProperties = {
    padding: '0.5rem 0.75rem',
    backgroundColor: 'var(--bg-primary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.84rem',
    outline: 'none',
    minWidth: '140px',
    flex: '1 1 150px',
  };

  return (
    <Card style={{ padding: '0.9rem 1.1rem' }}>
      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          placeholder="Module (e.g. sales, crm)"
          value={filters.module || ''}
          onChange={(e) => onChange({ ...filters, module: e.target.value || undefined, page: 1 })}
          style={inputStyle}
        />
        <input
          type="text"
          placeholder="Entity Type (e.g. invoice)"
          value={filters.entityType || ''}
          onChange={(e) => onChange({ ...filters, entityType: e.target.value || undefined, page: 1 })}
          style={inputStyle}
        />
        <input
          type="text"
          placeholder="Entity ID"
          value={filters.entityId || ''}
          onChange={(e) => onChange({ ...filters, entityId: e.target.value || undefined, page: 1 })}
          style={inputStyle}
        />
        <input
          type="text"
          placeholder="Actor User ID"
          value={filters.actorUserId || ''}
          onChange={(e) => onChange({ ...filters, actorUserId: e.target.value || undefined, page: 1 })}
          style={inputStyle}
        />
        <input
          type="text"
          placeholder="Action (e.g. CREATE)"
          value={filters.action || ''}
          onChange={(e) => onChange({ ...filters, action: e.target.value || undefined, page: 1 })}
          style={inputStyle}
        />
        <Button type="button" variant="secondary" size="sm" onClick={onReset}>
          Reset
        </Button>
      </div>
    </Card>
  );
};
