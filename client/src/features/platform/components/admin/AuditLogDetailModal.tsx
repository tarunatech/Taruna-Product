import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { GlobalAuditLogItemDto } from '../../types/platformAdmin.types';
import {
  formatAuditActorPrimary,
  formatAuditJsonPreview,
} from '../../utils/auditLogHelpers';
import { formatDateTimeOrDash } from '../../utils/subscriptionLifecycleHelpers';

interface AuditLogDetailModalProps {
  isOpen: boolean;
  log: GlobalAuditLogItemDto | null;
  onClose: () => void;
}

const preStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-primary)',
  border: '1px solid var(--border-color)',
  borderRadius: 'var(--radius-md)',
  padding: '0.75rem',
  fontSize: '0.78rem',
  overflow: 'auto',
  maxHeight: '280px',
  margin: 0,
  fontFamily: 'monospace',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  color: 'var(--text-primary)',
};

export const AuditLogDetailModal: React.FC<AuditLogDetailModalProps> = ({
  isOpen,
  log,
  onClose,
}) => {
  const [expandOld, setExpandOld] = useState(false);
  const [expandNew, setExpandNew] = useState(false);

  useEffect(() => {
    setExpandOld(false);
    setExpandNew(false);
  }, [isOpen, log?.id]);

  const oldPreview = log
    ? formatAuditJsonPreview(log.oldValues, { expanded: expandOld })
    : null;
  const newPreview = log
    ? formatAuditJsonPreview(log.newValues, { expanded: expandNew })
    : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Global Audit Record Details"
      maxWidth="780px"
    >
      {log && oldPreview && newPreview ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.86rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              paddingBottom: '0.75rem',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge variant="primary">{log.action}</Badge>
              <Badge variant="neutral">{log.targetType}</Badge>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {formatDateTimeOrDash(log.createdAt)}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.75rem',
              padding: '0.85rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Record ID</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.79rem', wordBreak: 'break-all' }}>
                {log.id}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Target ID</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.79rem', wordBreak: 'break-all' }}>
                {log.targetId}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Target Organization ID
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.79rem', wordBreak: 'break-all' }}>
                {log.targetOrganizationId || '—'}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Actor</div>
              <div>{formatAuditActorPrimary(log)}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Role: {log.actorPlatformRole || 'UNKNOWN'}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Actor User ID</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.79rem', wordBreak: 'break-all' }}>
                {log.actorUserId || '—'}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Actor Email Snapshot
              </div>
              <div style={{ wordBreak: 'break-word' }}>{log.actorEmailSnapshot || '—'}</div>
            </div>

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Correlation ID</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.79rem', wordBreak: 'break-all' }}>
                {log.correlationId || '—'}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>IP Address</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.79rem' }}>
                {log.ipAddress || '—'}
              </div>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              User Agent
            </div>
            <div
              style={{
                marginTop: '0.2rem',
                fontSize: '0.78rem',
                color: 'var(--text-secondary)',
                wordBreak: 'break-word',
              }}
            >
              {log.userAgent || '—'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Audit Reason
            </div>
            <div
              style={{
                marginTop: '0.2rem',
                padding: '0.6rem 0.75rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                color: log.reason ? 'var(--text-primary)' : 'var(--text-muted)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {log.reason || '—'}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '0.85rem',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.35rem',
                  gap: '0.5rem',
                }}
              >
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Old Values
                </span>
                {(oldPreview.isTruncated || expandOld) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setExpandOld((prev) => !prev)}
                  >
                    {expandOld
                      ? 'Compact preview'
                      : `Show full payload (${oldPreview.totalLength} chars)`}
                  </Button>
                )}
              </div>
              <pre style={preStyle}>{oldPreview.text}</pre>
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.35rem',
                  gap: '0.5rem',
                }}
              >
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  New Values
                </span>
                {(newPreview.isTruncated || expandNew) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setExpandNew((prev) => !prev)}
                  >
                    {expandNew
                      ? 'Compact preview'
                      : `Show full payload (${newPreview.totalLength} chars)`}
                  </Button>
                )}
              </div>
              <pre style={preStyle}>{newPreview.text}</pre>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.25rem' }}>
            <Button variant="primary" type="button" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
