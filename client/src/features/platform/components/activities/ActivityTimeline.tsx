import React from 'react';
import { Activity } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { PlatformActivity } from '../../types/platform.types';

interface ActivityTimelineProps {
  activities: PlatformActivity[];
  emptyMessage?: string;
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({
  activities,
  emptyMessage = 'No platform activities recorded yet.',
}) => {
  if (activities.length === 0) {
    return (
      <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {activities.map((item) => (
        <div
          key={item.id}
          style={{
            display: 'flex',
            gap: '0.85rem',
            padding: '0.9rem 1rem',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
          }}
        >
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '9px',
              backgroundColor: 'var(--primary-light)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Activity size={16} />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                {item.title}
              </span>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <Badge variant="primary">{item.activityType}</Badge>
                <Badge variant="neutral">{item.module}</Badge>
              </div>
            </div>

            {item.description && (
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                {item.description}
              </p>
            )}

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
              <span>Entity: <strong>{item.entityType}</strong> ({item.entityId})</span>
              <span>Actor: {item.actorUserId || 'System'}</span>
              <span>{new Date(item.createdAt).toLocaleString()}</span>
            </div>

            {item.metadata && Object.keys(item.metadata).length > 0 && (
              <pre
                style={{
                  marginTop: '0.5rem',
                  padding: '0.5rem 0.65rem',
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  overflowX: 'auto',
                  fontFamily: 'monospace',
                }}
              >
                {JSON.stringify(item.metadata, null, 2)}
              </pre>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
