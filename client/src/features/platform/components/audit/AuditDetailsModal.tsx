import React from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AuditLog } from '../../types/platform.types';

interface AuditDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditLog: AuditLog | null;
}

export const AuditDetailsModal: React.FC<AuditDetailsModalProps> = ({
  isOpen,
  onClose,
  auditLog,
}) => {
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
    <Modal isOpen={isOpen} onClose={onClose} title="Audit Log Details" maxWidth="740px">
      {auditLog && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.88rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <Badge variant="primary">{auditLog.action}</Badge>
              <Badge variant="neutral">{auditLog.module}</Badge>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {new Date(auditLog.createdAt).toLocaleString()}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Entity Type</div>
              <div style={{ fontWeight: 600 }}>{auditLog.entityType}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Entity ID</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{auditLog.entityId}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Actor User ID</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{auditLog.actorUserId || 'System'}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Correlation ID</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{auditLog.correlationId || '—'}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                Old Values
              </div>
              <pre style={preStyle}>
                {auditLog.oldValues ? JSON.stringify(auditLog.oldValues, null, 2) : 'null'}
              </pre>
            </div>
            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                New Values
              </div>
              <pre style={preStyle}>
                {auditLog.newValues ? JSON.stringify(auditLog.newValues, null, 2) : 'null'}
              </pre>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
