import React, { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useActivities } from '../../../hooks/useActivities';
import { PlatformActivityQuery } from '../../../types/platform.types';
import { ActivityTimeline } from '../../../components/activities/ActivityTimeline';

export const ActivitiesPage: React.FC = () => {
  const [filters, setFilters] = useState<PlatformActivityQuery>({
    page: 1,
    limit: 20,
  });

  const { data, isLoading, isError, error } = useActivities(filters);

  const inputStyle: React.CSSProperties = {
    padding: '0.5rem 0.75rem',
    backgroundColor: 'var(--bg-primary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.84rem',
    outline: 'none',
    minWidth: '150px',
    flex: '1 1 160px',
  };

  const items = data?.items || [];
  const meta = data?.meta;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Platform Activities
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
          Chronological activity timeline across organization entities and modules.
        </p>
      </div>

      <Card style={{ padding: '0.9rem 1.1rem' }}>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Module (e.g. sales, crm)"
            value={filters.module || ''}
            onChange={(e) => setFilters({ ...filters, module: e.target.value || undefined, page: 1 })}
            style={inputStyle}
          />
          <input
            type="text"
            placeholder="Entity Type"
            value={filters.entityType || ''}
            onChange={(e) => setFilters({ ...filters, entityType: e.target.value || undefined, page: 1 })}
            style={inputStyle}
          />
          <input
            type="text"
            placeholder="Entity ID"
            value={filters.entityId || ''}
            onChange={(e) => setFilters({ ...filters, entityId: e.target.value || undefined, page: 1 })}
            style={inputStyle}
          />
          <input
            type="text"
            placeholder="Activity Type (e.g. NOTE)"
            value={filters.activityType || ''}
            onChange={(e) => setFilters({ ...filters, activityType: e.target.value || undefined, page: 1 })}
            style={inputStyle}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setFilters({ page: 1, limit: 20 })}
          >
            Reset
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading platform activities...
        </div>
      ) : isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load activities: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <>
          <ActivityTimeline activities={items} />

          {meta && meta.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Page {meta.page} of {meta.totalPages} ({meta.total} total)
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={(filters.page || 1) <= 1}
                  onClick={() => setFilters((f) => ({ ...f, page: (f.page || 1) - 1 }))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={(filters.page || 1) >= meta.totalPages}
                  onClick={() => setFilters((f) => ({ ...f, page: (f.page || 1) + 1 }))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
