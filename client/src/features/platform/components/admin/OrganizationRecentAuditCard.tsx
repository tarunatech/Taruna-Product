import React, { useState } from 'react';
import { Eye, FileSearch } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { GlobalAuditLogItemDto } from '../../types/platformAdmin.types';
import { formatDateTimeOrDash } from '../../utils/subscriptionLifecycleHelpers';

interface OrganizationRecentAuditCardProps {
  logs: GlobalAuditLogItemDto[];
  isLoading: boolean;
}

export const OrganizationRecentAuditCard: React.FC<OrganizationRecentAuditCardProps> = ({
  logs,
  isLoading,
}) => {
  const [selectedLog, setSelectedLog] = useState<GlobalAuditLogItemDto | null>(null);

  const preStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    padding: '0.75rem',
    fontSize: '0.78rem',
    overflowX: 'auto',
    maxHeight: '220px',
    margin: 0,
    fontFamily: 'monospace',
  };

  return (
    <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileSearch size={17} color="var(--primary)" />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Recent Global Audit Activity</h2>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Latest {logs.length} event{logs.length === 1 ? '' : 's'}
        </span>
      </div>

      {isLoading ? (
        <div style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Loading recent global audit activity...
        </div>
      ) : logs.length === 0 ? (
        <div style={{ padding: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
          No global audit events recorded for this organization yet.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '0.55rem 0.7rem' }}>Timestamp</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Target</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Action</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Actor</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Reason</th>
                <th style={{ padding: '0.55rem 0.7rem', textAlign: 'right' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.6rem 0.7rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {formatDateTimeOrDash(log.createdAt)}
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem' }}>
                    <Badge variant="neutral">{log.targetType}</Badge>
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem' }}>
                    <Badge variant="primary">{log.action}</Badge>
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem', fontSize: '0.78rem' }}>
                    <div>{log.actorEmailSnapshot || log.actorUserId || 'System'}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {log.actorPlatformRole}
                    </div>
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem', maxWidth: '280px' }}>
                    {log.reason || '—'}
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem', textAlign: 'right' }}>
                    <Button size="sm" variant="ghost" type="button" onClick={() => setSelectedLog(log)}>
                      <Eye size={14} /> Inspect
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Global Audit Record Details"
        maxWidth="740px"
      >
        {selectedLog && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.86rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Badge variant="primary">{selectedLog.action}</Badge>
                <Badge variant="neutral">{selectedLog.targetType}</Badge>
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {formatDateTimeOrDash(selectedLog.createdAt)}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Actor</div>
                <div>{selectedLog.actorEmailSnapshot || selectedLog.actorUserId || 'System'}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target ID</div>
                <div style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{selectedLog.targetId}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Correlation ID</div>
                <div style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
                  {selectedLog.correlationId || '—'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Reason</div>
                <div>{selectedLog.reason || '—'}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                  Old Values
                </div>
                <pre style={preStyle}>
                  {selectedLog.oldValues ? JSON.stringify(selectedLog.oldValues, null, 2) : 'null'}
                </pre>
              </div>
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                  New Values
                </div>
                <pre style={preStyle}>
                  {selectedLog.newValues ? JSON.stringify(selectedLog.newValues, null, 2) : 'null'}
                </pre>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="secondary" type="button" onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
};
