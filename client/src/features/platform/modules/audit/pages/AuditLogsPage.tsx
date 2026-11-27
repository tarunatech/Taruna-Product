import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { useAuditLogs } from '../../../hooks/useAuditLogs';
import { AuditLog, AuditLogQuery } from '../../../types/platform.types';
import { AuditFilters } from '../../../components/audit/AuditFilters';
import { AuditDetailsModal } from '../../../components/audit/AuditDetailsModal';

export const AuditLogsPage: React.FC = () => {
  const [filters, setFilters] = useState<AuditLogQuery>({
    page: 1,
    limit: 20,
  });
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const { data, isLoading, isError, error } = useAuditLogs(filters);

  const columns: Column<AuditLog>[] = [
    {
      header: 'Timestamp',
      render: (log) => (
        <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          {new Date(log.createdAt).toLocaleString()}
        </span>
      ),
      width: '175px',
    },
    {
      header: 'Module',
      render: (log) => <Badge variant="neutral">{log.module}</Badge>,
      width: '110px',
    },
    {
      header: 'Action',
      render: (log) => <Badge variant="primary">{log.action}</Badge>,
      width: '130px',
    },
    {
      header: 'Entity',
      render: (log) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{log.entityType}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
            {log.entityId}
          </div>
        </div>
      ),
    },
    {
      header: 'Actor',
      render: (log) => (
        <span style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
          {log.actorUserId || 'System'}
        </span>
      ),
      width: '160px',
    },
    {
      header: 'Details',
      render: (log) => (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" onClick={() => setSelectedLog(log)}>
            <Eye size={14} /> Inspect
          </Button>
        </div>
      ),
      width: '100px',
    },
  ];

  const items = data?.items || [];
  const meta = data?.meta;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Audit Logs
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
          Immutable compliance trail of tenant actions and entity state changes.
        </p>
      </div>

      <AuditFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters({ page: 1, limit: 20 })}
      />

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load audit logs: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={items}
            isLoading={isLoading}
            emptyMessage="No audit logs match your filters."
          />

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

      <AuditDetailsModal
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        auditLog={selectedLog}
      />
    </div>
  );
};
