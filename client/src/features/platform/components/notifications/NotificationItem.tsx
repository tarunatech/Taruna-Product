import React from 'react';
import { Check } from 'lucide-react';
import { PlatformNotification } from '../../types/platform.types';

interface NotificationItemProps {
  notification: PlatformNotification;
  onMarkAsRead?: (id: string) => void;
  compact?: boolean;
}

export const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onMarkAsRead,
  compact = false,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: '0.65rem',
        padding: compact ? '0.6rem 0.7rem' : '0.85rem 1rem',
        borderRadius: '8px',
        backgroundColor: notification.isRead ? 'transparent' : 'var(--primary-light)',
        border: '1px solid var(--border-color)',
      }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          {!notification.isRead && (
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '999px',
                backgroundColor: 'var(--primary)',
                flexShrink: 0,
              }}
            />
          )}
          <span style={{ fontWeight: 600, fontSize: compact ? '0.8rem' : '0.88rem', color: 'var(--text-primary)' }}>
            {notification.title}
          </span>
        </div>
        <p style={{ fontSize: compact ? '0.75rem' : '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
          {notification.body}
        </p>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
          {new Date(notification.createdAt).toLocaleString()} • {notification.priority}
        </div>
      </div>

      {!notification.isRead && onMarkAsRead && (
        <button
          type="button"
          onClick={() => onMarkAsRead(notification.id)}
          title="Mark as read"
          style={{
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '6px',
            padding: '0.25rem 0.4rem',
            cursor: 'pointer',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.25rem',
            fontSize: '0.72rem',
            flexShrink: 0,
          }}
        >
          <Check size={12} />
          {!compact && <span>Read</span>}
        </button>
      )}
    </div>
  );
};
